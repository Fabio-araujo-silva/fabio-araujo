/**
 * Ponte do Google Drive — as duas rotas, como funções puras (as funções da
 * Vercel em funcoes/drive-*.ts só adaptam req/res). Contrato em docs/login.md.
 *
 *   POST /api/drive/token        { concessao }  + Authorization: Bearer <token do login>
 *                                → 200 { access_token, expires_in, scope }
 *   POST /api/drive/desconectar  { concessao }  + Authorization: Bearer <token do login>
 *                                → 204 (revoga o refresh token no Google)
 *
 * Os dois conferem, nesta ordem: origem (CORS só pros apps com "drive": true
 * e localhost), token do login (assinatura, validade, aud = Origin), a
 * concessão (cifra intacta, mesmo sub e mesma origem do token). Erros saem
 * só com um código curto, sem detalhe interno; nada de token em log.
 */
import { verificarToken, voltaPermitida } from './login.ts'
import { abrirConcessao, temEscopoDrive } from './drive.ts'
import type { ConfigLogin, Deps, Resposta } from './servico-login.ts'

/** corpo de verdade: {"concessao":"<~300 caracteres>"} */
export const LIMITE_DO_CORPO = 4096
const TEMPO_DO_GOOGLE_MS = 8000

export interface PedidoDrive {
  metodo: string
  /** cabeçalho Origin */
  origem?: string
  /** cabeçalho Authorization */
  autorizacao?: string
  /** corpo cru; null = passou do limite */
  corpo?: string | null
}

const SEM_ORIGENS: ReadonlySet<string> = new Set()

/** Origem exata (sem caminho) de um app com Drive, ou de localhost. */
export function origemDoDrive(origem: string | undefined, c: Pick<ConfigLogin, 'origensDrive'>): string | null {
  if (!origem) return null
  const ok = voltaPermitida(origem, c.origensDrive ?? SEM_ORIGENS)
  return ok && ok.origem === origem ? ok.origem : null
}

function cors(origem: string): Record<string, string> {
  return { 'access-control-allow-origin': origem, vary: 'Origin' }
}

function json(status: number, corpo: unknown, origem: string | null): Resposta {
  return {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(origem ? cors(origem) : { vary: 'Origin' }) },
    corpo: JSON.stringify(corpo),
  }
}

const erro = (status: number, codigo: string, origem: string | null) => json(status, { erro: codigo }, origem)

/** Tudo o que as duas rotas conferem antes de falar com o Google. */
function conferir(p: PedidoDrive, c: ConfigLogin, d: Deps): { origem: string; rt: string } | Resposta {
  const origem = origemDoDrive(p.origem, c)
  if (!origem) return erro(403, 'origem', null)
  if (p.metodo === 'OPTIONS') {
    return {
      status: 204,
      headers: {
        ...cors(origem),
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '600',
        'cache-control': 'no-store',
      },
    }
  }
  if (p.metodo !== 'POST') {
    const r = erro(405, 'metodo', origem)
    return { ...r, headers: { ...r.headers, allow: 'POST, OPTIONS' } }
  }
  if (p.corpo === null) return erro(413, 'grande', origem)

  const m = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(p.autorizacao ?? '')
  if (!m) return erro(401, 'login', origem)
  let login: { sub: string; aud: string }
  try {
    const agora = Math.floor((d.agora?.() ?? Date.now()) / 1000)
    login = verificarToken(m[1]!, c.chave.publica, { iss: c.hub, aud: origem, agora })
  } catch {
    return erro(401, 'login', origem)
  }

  let concessao: unknown
  try {
    concessao = (JSON.parse(p.corpo ?? '') as { concessao?: unknown } | null)?.concessao
  } catch {
    return erro(400, 'pedido', origem)
  }
  if (typeof concessao !== 'string') return erro(400, 'pedido', origem)
  const aberta = abrirConcessao(concessao, c.chave)
  if (!aberta || aberta.sub !== login.sub || aberta.aud !== login.aud) return erro(403, 'concessao', origem)
  return { origem, rt: aberta.rt }
}

const ehResposta = (x: object): x is Resposta => 'status' in x

async function postarNoGoogle(url: string, corpo: Record<string, string>, d: Deps): Promise<{ status: number; ok: boolean; j: Record<string, unknown> }> {
  const r = await (d.fetch ?? fetch)(url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(corpo),
    signal: AbortSignal.timeout(TEMPO_DO_GOOGLE_MS),
  })
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
  return { status: r.status, ok: r.ok, j: j && typeof j === 'object' ? j : {} }
}

/** POST /api/drive/token — troca a concessão por um access token curto do Drive. */
export async function tokenDoDrive(p: PedidoDrive, c: ConfigLogin, d: Deps = {}): Promise<Resposta> {
  const ok = conferir(p, c, d)
  if (ehResposta(ok)) return ok
  let g: Awaited<ReturnType<typeof postarNoGoogle>>
  try {
    g = await postarNoGoogle(
      'https://oauth2.googleapis.com/token',
      { grant_type: 'refresh_token', refresh_token: ok.rt, client_id: c.clientId, client_secret: c.clientSecret },
      d,
    )
  } catch {
    return erro(502, 'google', ok.origem)
  }
  // a pessoa tirou o acesso (ou o refresh token venceu): o app precisa conectar de novo
  if (g.j.error === 'invalid_grant') return erro(409, 'revogada', ok.origem)
  const { access_token, expires_in, scope } = g.j
  if (!g.ok || typeof access_token !== 'string' || typeof expires_in !== 'number') return erro(502, 'google', ok.origem)
  if (!temEscopoDrive(scope)) return erro(409, 'revogada', ok.origem)
  return json(200, { access_token, expires_in, scope }, ok.origem)
}

/** POST /api/drive/desconectar — revoga o refresh token no Google. */
export async function desconectarDrive(p: PedidoDrive, c: ConfigLogin, d: Deps = {}): Promise<Resposta> {
  const ok = conferir(p, c, d)
  if (ehResposta(ok)) return ok
  try {
    const g = await postarNoGoogle('https://oauth2.googleapis.com/revoke', { token: ok.rt }, d)
    // invalid_token = já estava revogado: pra quem pediu, dá no mesmo
    if (!g.ok && g.j.error !== 'invalid_token') return erro(502, 'google', ok.origem)
  } catch {
    return erro(502, 'google', ok.origem)
  }
  return { status: 204, headers: { ...cors(ok.origem), 'cache-control': 'no-store' } }
}
