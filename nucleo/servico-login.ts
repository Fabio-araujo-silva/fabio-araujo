/**
 * O serviço de login da vitrine: as quatro rotas, como funções puras que
 * recebem um pedido simples e devolvem uma resposta simples. As funções da
 * Vercel (funcoes/entrar*.ts, funcoes/sair.ts, funcoes/jwks.ts) só adaptam req/res.
 *
 *   GET /api/entrar?volta=<url>     → já entrou na vitrine? volta na hora com o token.
 *                                     Senão, vai pro Google (PKCE + estado num cookie selado).
 *       …&n=<nonce>                 → o pedido da aba (login.js): volta igual no fragmento (fa_n),
 *                                     pra o app só aceitar a volta que ELE pediu.
 *       …&drive=1                   → sempre pelo Google, pedindo também a pasta oculta do app
 *                                     no Drive; volta com a concessão (nucleo/drive.ts).
 *   GET /api/entrar/google?code&state → troca o código, cria a sessão da vitrine
 *                                     (cookie de 30 dias) e volta com o token.
 *   GET /api/sair?volta=<url>       → apaga a sessão da vitrine e volta.
 *   GET /.well-known/jwks.json      → a chave pública, pros apps conferirem o token.
 */
import {
  abrirSelo,
  aleatorio,
  assinarToken,
  cookie,
  desafioPkce,
  jwks,
  lerCookies,
  lerIdTokenGoogle,
  segredoDosSelos,
  selar,
  verificarToken,
  voltaPermitida,
  type DadosDoToken,
  type ParDeChaves,
  type Usuario,
} from './login.ts'
import { ESCOPO_DRIVE, selarConcessao, temEscopoDrive } from './drive.ts'

export const DIAS_DE_SESSAO = 30
const SEG_DIA = 86_400
export const COOKIE_SESSAO = 'fa_sessao'
const COOKIE_OAUTH = 'fa_oauth'

export interface ConfigLogin {
  /** endereço da vitrine, sem barra no fim (emissor dos tokens) */
  hub: string
  clientId: string
  clientSecret: string
  chave: ParDeChaves
  /** origens que podem receber token (projetos com "login": true) */
  origens: ReadonlySet<string>
  /** origens que podem conectar o Google Drive (projetos com "drive": true) */
  origensDrive?: ReadonlySet<string>
}

export interface Pedido {
  url: string
  cookie?: string
}

export interface Resposta {
  status: number
  headers: Record<string, string | string[]>
  corpo?: string
}

export interface Deps {
  fetch?: typeof fetch
  agora?: () => number
}

const seg = (d: Deps) => Math.floor((d.agora?.() ?? Date.now()) / 1000)

function redirecionar(para: string, cookies: string[] = []): Resposta {
  return { status: 302, headers: { location: para, 'cache-control': 'no-store', ...(cookies.length ? { 'set-cookie': cookies } : {}) } }
}

function pagina(status: number, titulo: string, texto: string): Resposta {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
  return {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    corpo: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)}</title><body style="font:16px system-ui;background:#09090b;color:#f5f5f7;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center"><div><h1 style="font-size:22px">${esc(titulo)}</h1><p style="color:#a1a1aa;max-width:46ch">${esc(texto)}</p></div>`,
  }
}

function tokenPara(u: Usuario, aud: string, amr: DadosDoToken['amr'], c: ConfigLogin, agora: number): string {
  return assinarToken({ ...u, iss: c.hub, aud, iat: agora, exp: agora + DIAS_DE_SESSAO * SEG_DIA, amr }, c.chave)
}

/**
 * O token vai no fragmento: não aparece em log de servidor nem no Referer.
 * Pra própria vitrine (o painel do dono, docs/ordem.md) volta SEM token: lá o
 * cookie de sessão basta, e um token com aud = vitrine valeria como a sessão inteira.
 */
function voltarCom(url: string, token: string, cookies: string[] = [], extra = '', hub?: string): Resposta {
  if (hub && new URL(url).origin === hub) return redirecionar(url, cookies)
  return redirecionar(`${url}#fa_login=${token}${extra}`, cookies)
}

/** Pra onde o login pode voltar: os apps com "login": true e a própria vitrine (o painel do dono). */
const voltasDoLogin = (c: ConfigLogin): ReadonlySet<string> => new Set([...c.origens, c.hub])

const SEM_ORIGENS: ReadonlySet<string> = new Set()

/**
 * O `n` do pedido: nonce que o login.js sorteia por aba (≥ 128 bits em base64url, guardado no
 * sessionStorage dela). A vitrine só o devolve igual, no fragmento (`fa_n`); quem confere é o
 * login.js, que recusa a concessão do Drive (e o login com `fa_n` trocado) que a aba não pediu.
 */
export const FORMATO_DO_PEDIDO = /^[\w-]{22,128}$/

/** `&fa_n=<n>` pro fragmento da volta, ou nada (app com login.js antigo, que não manda `n`). */
const comPedido = (n: string | undefined) => (n ? `&fa_n=${n}` : '')

interface EstadoOAuth {
  nonce: string
  verificador: string
  volta: string
  origem: string
  exp: number
  /** pediu também o Google Drive (?drive=1) */
  drive?: true
  /** o nonce da aba que pediu (?n=), devolvido como fa_n */
  n?: string
}

export function entrar(p: Pedido, c: ConfigLogin, d: Deps = {}): Resposta {
  const u = new URL(p.url)
  const drive = u.searchParams.get('drive') === '1'
  const volta = voltaPermitida(u.searchParams.get('volta'), drive ? (c.origensDrive ?? SEM_ORIGENS) : voltasDoLogin(c))
  if (!volta) {
    return drive
      ? pagina(400, 'Endereço de volta não permitido', 'Esse app não está liberado pra usar o Google Drive pela vitrine.')
      : pagina(400, 'Endereço de volta não permitido', 'Esse app não está liberado pra usar o login da vitrine.')
  }
  // sem n: login.js antigo, segue como sempre (o app aceita o login, mas nunca uma concessão do Drive)
  const n = u.searchParams.get('n') ?? undefined
  if (n !== undefined && !FORMATO_DO_PEDIDO.test(n)) {
    return pagina(400, 'Pedido de login inválido', 'Volte pro app, recarregue a página e tente de novo.')
  }
  const agora = seg(d)

  // já entrou na vitrine (outro app, outro dia): volta na hora, sem passar pelo Google.
  // Com o Drive não tem atalho: só o Google dá o refresh token.
  const sessao = lerCookies(p.cookie)[COOKIE_SESSAO]
  if (sessao && !drive && u.searchParams.get('trocar') !== '1') {
    try {
      const s = verificarToken(sessao, c.chave.publica, { iss: c.hub, aud: c.hub, agora })
      const { sub, email, nome, foto } = s
      return voltarCom(volta.url, tokenPara({ sub, email, nome, foto }, volta.origem, 'sessao', c, agora), [], comPedido(n), c.hub)
    } catch {
      // sessão velha ou de outra chave: segue pro Google
    }
  }

  const estado: EstadoOAuth = { nonce: aleatorio(16), verificador: aleatorio(32), volta: volta.url, origem: volta.origem, exp: agora + 600 }
  if (drive) estado.drive = true
  if (n) estado.n = n
  const google = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  google.search = new URLSearchParams({
    client_id: c.clientId,
    redirect_uri: `${c.hub}/api/entrar/google`,
    response_type: 'code',
    scope: drive ? `openid email profile ${ESCOPO_DRIVE}` : 'openid email profile',
    state: estado.nonce,
    code_challenge: desafioPkce(estado.verificador),
    code_challenge_method: 'S256',
    // sempre a escolha da conta (o navegador pode estar logado em outra). Com o Drive: refresh token
    // (offline) e a tela de consentimento sempre, senão o Google não o devolve de novo
    ...(drive ? { access_type: 'offline', prompt: 'select_account consent', include_granted_scopes: 'true' } : { prompt: 'select_account' }),
  }).toString()
  return redirecionar(google.href, [cookie(COOKIE_OAUTH, selar(estado, segredoDosSelos(c.chave)), 600, '/api/entrar')])
}

export async function voltaDoGoogle(p: Pedido, c: ConfigLogin, d: Deps = {}): Promise<Resposta> {
  const u = new URL(p.url)
  const agora = seg(d)
  const apagarEstado = cookie(COOKIE_OAUTH, '', 0, '/api/entrar')
  const estado = abrirSelo<EstadoOAuth>(lerCookies(p.cookie)[COOKIE_OAUTH], segredoDosSelos(c.chave))
  if (u.searchParams.get('error')) {
    const volta = estado && voltaPermitida(estado.volta, voltasDoLogin(c))
    // cancelou a tela do Google ao conectar o Drive: o app, que só olha FaLogin.drive, também fica sabendo
    const extra = estado?.drive ? '&fa_drive_erro=negado' : ''
    return volta
      ? redirecionar(`${volta.url}#fa_login_erro=cancelado${comPedido(estado?.n)}${extra}`, [apagarEstado])
      : pagina(400, 'Login cancelado', 'Você pode fechar esta aba.')
  }
  if (!estado || estado.exp < agora || estado.nonce !== u.searchParams.get('state')) {
    return pagina(400, 'Login expirado', 'Esse pedido de login venceu ou não veio daqui. Volte pro app e tente de novo.')
  }
  const volta = voltaPermitida(estado.volta, estado.drive ? (c.origensDrive ?? SEM_ORIGENS) : voltasDoLogin(c))
  const codigo = u.searchParams.get('code')
  if (!volta || !codigo) return pagina(400, 'Login inválido', 'Faltou informação no retorno do Google.')

  const f = d.fetch ?? fetch
  let usuario: Usuario
  let doGoogle: { refresh_token?: unknown; scope?: unknown }
  try {
    const r = await f('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: codigo,
        client_id: c.clientId,
        client_secret: c.clientSecret,
        redirect_uri: `${c.hub}/api/entrar/google`,
        grant_type: 'authorization_code',
        code_verifier: estado.verificador,
      }),
    })
    const j = (await r.json()) as { id_token?: string; refresh_token?: unknown; scope?: unknown }
    if (!r.ok || !j.id_token) throw new Error(`google ${r.status}`)
    usuario = lerIdTokenGoogle(j.id_token, c.clientId, agora)
    doGoogle = j
  } catch {
    return pagina(502, 'O Google não confirmou o login', 'Tente de novo em instantes.')
  }

  // Drive: o login vale de qualquer jeito; a concessão só sai com o escopo marcado e o refresh token.
  // Fragmento: #fa_login=<token>[&fa_n=<n>][&fa_drive=<concessão> | &fa_drive_erro=…]
  let extra = comPedido(estado.n)
  if (estado.drive) {
    if (!temEscopoDrive(doGoogle.scope)) extra += '&fa_drive_erro=negado'
    else if (typeof doGoogle.refresh_token !== 'string' || !doGoogle.refresh_token) extra += '&fa_drive_erro=falhou'
    else {
      const em = d.agora?.() ?? Date.now()
      extra += `&fa_drive=${selarConcessao({ v: 1, sub: usuario.sub, aud: volta.origem, rt: doGoogle.refresh_token, em }, c.chave)}`
    }
  }

  const sessao = tokenPara(usuario, c.hub, 'google', c, agora)
  return voltarCom(
    volta.url,
    tokenPara(usuario, volta.origem, 'google', c, agora),
    [apagarEstado, cookie(COOKIE_SESSAO, sessao, DIAS_DE_SESSAO * SEG_DIA)],
    extra,
    c.hub,
  )
}

export function sair(p: Pedido, c: ConfigLogin): Resposta {
  const volta = voltaPermitida(new URL(p.url).searchParams.get('volta'), voltasDoLogin(c))
  return redirecionar(volta?.url ?? c.hub, [cookie(COOKIE_SESSAO, '', 0)])
}

export function chavePublica(c: Pick<ConfigLogin, 'chave'>): Resposta {
  return {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'public, max-age=300, s-maxage=3600',
      'access-control-allow-origin': '*',
    },
    corpo: JSON.stringify(jwks(c.chave)),
  }
}
