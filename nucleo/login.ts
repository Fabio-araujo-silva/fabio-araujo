/**
 * Login com Google pra todos os projetos — o núcleo (Node, sem dependência).
 *
 * Como funciona (detalhes em docs/login.md):
 *   1. o app manda a pessoa pra  <vitrine>/api/entrar?volta=<endereço do app>
 *   2. a vitrine faz o login com o Google (um cliente OAuth só, pra tudo)
 *   3. volta pro app com  #fa_login=<token>  — um JWT assinado com Ed25519
 *      pela vitrine, com aud = origem do app
 *   4. o app confere o token com a chave pública (<vitrine>/.well-known/jwks.json)
 *
 * Os *.vercel.app não dividem cookie entre si (cada um é um site), então
 * não dá pra ter uma sessão "global": o token viaja no fragmento da URL, que
 * não vai pro servidor nem pro Referer.
 */
import { createHash, createHmac, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign, timingSafeEqual, verify, type KeyObject } from 'node:crypto'

// ---------- base64url ----------

export const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url')
export const deB64url = (s: string) => Buffer.from(s, 'base64url')

// ---------- chaves ----------

export interface ParDeChaves {
  privada: KeyObject
  publica: KeyObject
  kid: string
}

/** Gera um par Ed25519 e devolve a privada em PEM (o que vai pra variável de ambiente). */
export function gerarChave(): { pem: string; kid: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  return { pem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), kid: kidDe(publicKey) }
}

/** kid = 8 bytes do hash da chave pública: muda sozinho se a chave mudar. */
export function kidDe(publica: KeyObject): string {
  const der = publica.export({ type: 'spki', format: 'der' })
  return b64url(createHash('sha256').update(der).digest().subarray(0, 8))
}

/** Lê a chave privada (PEM, ou PEM em base64 numa linha só, que é mais fácil de pôr em env). */
export function lerChave(pemOuBase64: string): ParDeChaves {
  const texto = pemOuBase64.includes('BEGIN') ? pemOuBase64 : Buffer.from(pemOuBase64, 'base64').toString('utf8')
  const privada = createPrivateKey(texto.replace(/\\n/g, '\n'))
  const publica = createPublicKey(privada)
  return { privada, publica, kid: kidDe(publica) }
}

export function jwks(par: Pick<ParDeChaves, 'publica' | 'kid'>) {
  const jwk = par.publica.export({ format: 'jwk' }) as { kty: string; crv: string; x: string }
  return { keys: [{ kty: jwk.kty, crv: jwk.crv, x: jwk.x, kid: par.kid, alg: 'EdDSA', use: 'sig' }] }
}

// ---------- token (JWT EdDSA) ----------

export interface Usuario {
  /** "google:<id do Google>" — estável, não muda se a pessoa trocar o e-mail */
  sub: string
  email: string
  nome: string | null
  foto: string | null
}

export interface DadosDoToken extends Usuario {
  iss: string
  aud: string
  iat: number
  exp: number
  /** como entrou: "google" (passou pelo Google agora) ou "sessao" (já tinha entrado na vitrine) */
  amr: 'google' | 'sessao'
}

export function assinarToken(d: DadosDoToken, par: Pick<ParDeChaves, 'privada' | 'kid'>): string {
  const cabeca = b64url(JSON.stringify({ alg: 'EdDSA', typ: 'JWT', kid: par.kid }))
  const corpo = b64url(JSON.stringify(d))
  const assinatura = sign(null, Buffer.from(`${cabeca}.${corpo}`), par.privada)
  return `${cabeca}.${corpo}.${b64url(assinatura)}`
}

export class TokenInvalido extends Error {}

/** Confere assinatura, emissor, público e validade. Lança TokenInvalido. */
export function verificarToken(
  token: string,
  publica: KeyObject,
  esperado: { iss: string; aud: string; agora?: number },
): DadosDoToken {
  const partes = token.split('.')
  if (partes.length !== 3) throw new TokenInvalido('formato')
  const [cabeca, corpo, assinatura] = partes as [string, string, string]
  let h: { alg?: string }
  let d: DadosDoToken
  try {
    h = JSON.parse(deB64url(cabeca).toString('utf8'))
    d = JSON.parse(deB64url(corpo).toString('utf8'))
  } catch {
    throw new TokenInvalido('formato')
  }
  if (h.alg !== 'EdDSA') throw new TokenInvalido('algoritmo')
  if (!verify(null, Buffer.from(`${cabeca}.${corpo}`), publica, deB64url(assinatura))) throw new TokenInvalido('assinatura')
  const agora = esperado.agora ?? Math.floor(Date.now() / 1000)
  if (d.iss !== esperado.iss) throw new TokenInvalido('emissor')
  if (d.aud !== esperado.aud) throw new TokenInvalido('publico')
  if (typeof d.exp !== 'number' || d.exp <= agora) throw new TokenInvalido('vencido')
  return d
}

// ---------- pra onde pode voltar ----------

/**
 * Só volta pra origens da lista (os projetos do registro com login ligado)
 * ou pra localhost (desenvolvimento). Devolve a URL limpa (sem fragmento) e a
 * origem, ou null. Isso impede que alguém use a vitrine pra mandar um token
 * pra um site qualquer.
 */
export function voltaPermitida(volta: string | null | undefined, origens: ReadonlySet<string>): { url: string; origem: string } | null {
  if (!volta) return null
  let u: URL
  try {
    u = new URL(volta)
  } catch {
    return null
  }
  const local = u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')
  if (!local && (u.protocol !== 'https:' || !origens.has(u.origin))) return null
  if (u.username || u.password) return null
  u.hash = ''
  return { url: u.href, origem: u.origin }
}

// ---------- estado do OAuth (contra CSRF) e PKCE ----------

export function aleatorio(bytes = 32): string {
  return b64url(randomBytes(bytes))
}

/** PKCE S256: o desafio que vai pro Google a partir do verificador que fica no cookie. */
export function desafioPkce(verificador: string): string {
  return b64url(createHash('sha256').update(verificador).digest())
}

/** Selo HMAC pra cookies da vitrine (estado do OAuth); a chave sai da chave privada. */
export function selar(valor: unknown, segredo: string): string {
  const corpo = b64url(JSON.stringify(valor))
  return `${corpo}.${b64url(createHmac('sha256', segredo).update(corpo).digest())}`
}

export function abrirSelo<T>(selado: string | undefined, segredo: string): T | null {
  if (!selado) return null
  const [corpo, mac] = selado.split('.')
  if (!corpo || !mac) return null
  const certo = createHmac('sha256', segredo).update(corpo).digest()
  const veio = deB64url(mac)
  if (veio.length !== certo.length || !timingSafeEqual(veio, certo)) return null
  try {
    return JSON.parse(deB64url(corpo).toString('utf8')) as T
  } catch {
    return null
  }
}

export function segredoDosSelos(par: Pick<ParDeChaves, 'privada'>): string {
  const der = par.privada.export({ type: 'pkcs8', format: 'der' })
  return createHash('sha256').update('fa-login:selos:').update(der).digest('base64url')
}

// ---------- id_token do Google ----------

export interface IdTokenGoogle {
  iss: string
  aud: string
  sub: string
  email?: string
  email_verified?: boolean
  name?: string
  picture?: string
  exp: number
}

/**
 * Lê o id_token que o Google devolveu NA TROCA DO CÓDIGO (servidor ↔ Google,
 * por TLS, com o segredo do cliente). Nesse caminho a própria documentação do
 * Google dispensa conferir a assinatura; conferimos emissor, público, validade
 * e e-mail verificado.
 */
export function lerIdTokenGoogle(idToken: string, clientId: string, agora = Math.floor(Date.now() / 1000)): Usuario {
  const corpo = idToken.split('.')[1]
  if (!corpo) throw new TokenInvalido('id_token')
  const d = JSON.parse(deB64url(corpo).toString('utf8')) as IdTokenGoogle
  if (d.iss !== 'https://accounts.google.com' && d.iss !== 'accounts.google.com') throw new TokenInvalido('emissor google')
  if (d.aud !== clientId) throw new TokenInvalido('publico google')
  if (d.exp <= agora) throw new TokenInvalido('vencido google')
  if (!d.email || d.email_verified !== true) throw new TokenInvalido('email nao verificado')
  return { sub: `google:${d.sub}`, email: d.email.toLowerCase(), nome: d.name ?? null, foto: d.picture ?? null }
}

// ---------- cookies ----------

export function lerCookies(cabecalho: string | undefined): Record<string, string> {
  const r: Record<string, string> = {}
  for (const parte of (cabecalho ?? '').split(';')) {
    const i = parte.indexOf('=')
    if (i < 0) continue
    r[parte.slice(0, i).trim()] = decodeURIComponent(parte.slice(i + 1).trim())
  }
  return r
}

export function cookie(nome: string, valor: string, maxAgeSeg: number, caminho = '/'): string {
  return `${nome}=${encodeURIComponent(valor)}; Path=${caminho}; Max-Age=${maxAgeSeg}; HttpOnly; Secure; SameSite=Lax`
}
