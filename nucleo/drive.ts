/**
 * Ponte do Google Drive — a CONCESSÃO (Node, sem dependência).
 *
 * Quando a pessoa conecta o Drive num app (docs/login.md, seção Google Drive),
 * o Google devolve um refresh token pra vitrine. A vitrine NÃO guarda esse
 * token: ela o cifra numa "concessão" e entrega pro app, que a guarda no
 * navegador. Só a vitrine abre a concessão (a chave sai da FA_LOGIN_CHAVE),
 * e só a troca por um access token curto quando o app mostra também o token
 * do login da mesma pessoa e da mesma origem.
 *
 * Formato: base64url( iv[12] ‖ cifrado ‖ etiqueta[16] ), AES-256-GCM, com
 * chave = HKDF-SHA256(bytes DER PKCS#8 da chave privada FA_LOGIN_CHAVE,
 * salt "fa-drive", info "concessao-v1"). Dentro: { v: 1, sub, aud, rt, em }.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { b64url, deB64url, type ParDeChaves } from './login.ts'

/** Escopo da pasta oculta do app no Drive da pessoa. */
export const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.appdata'

export interface Concessao {
  v: 1
  /** a pessoa ("google:<id>"), igual ao sub do token do login */
  sub: string
  /** origem do app que recebeu a concessão */
  aud: string
  /** refresh token do Google (nunca sai da vitrine em claro) */
  rt: string
  /** quando foi concedida (ms) */
  em: number
}

const IV = 12
const ETIQUETA = 16
/** concessão real tem uns 300 caracteres; nada além disso é aceito */
export const TAMANHO_MAXIMO_CONCESSAO = 2048

const chaves = new WeakMap<object, Buffer>()

function chaveDaConcessao(par: Pick<ParDeChaves, 'privada'>): Buffer {
  const pronta = chaves.get(par.privada)
  if (pronta) return pronta
  const der = par.privada.export({ type: 'pkcs8', format: 'der' })
  const chave = Buffer.from(hkdfSync('sha256', der, 'fa-drive', 'concessao-v1', 32))
  chaves.set(par.privada, chave)
  return chave
}

export function selarConcessao(c: Concessao, par: Pick<ParDeChaves, 'privada'>): string {
  const iv = randomBytes(IV)
  const cifra = createCipheriv('aes-256-gcm', chaveDaConcessao(par), iv)
  const cifrado = Buffer.concat([cifra.update(JSON.stringify(c), 'utf8'), cifra.final()])
  return b64url(Buffer.concat([iv, cifrado, cifra.getAuthTag()]))
}

/** Abre e confere o formato. Adulterada, de outra chave ou malformada: null. */
export function abrirConcessao(selada: unknown, par: Pick<ParDeChaves, 'privada'>): Concessao | null {
  if (typeof selada !== 'string' || selada.length > TAMANHO_MAXIMO_CONCESSAO || !/^[\w-]+$/.test(selada)) return null
  const bytes = deB64url(selada)
  if (bytes.length <= IV + ETIQUETA) return null
  try {
    const decifra = createDecipheriv('aes-256-gcm', chaveDaConcessao(par), bytes.subarray(0, IV))
    decifra.setAuthTag(bytes.subarray(bytes.length - ETIQUETA))
    const claro = Buffer.concat([decifra.update(bytes.subarray(IV, bytes.length - ETIQUETA)), decifra.final()])
    const c = JSON.parse(claro.toString('utf8')) as Partial<Concessao>
    if (c.v !== 1 || typeof c.sub !== 'string' || typeof c.aud !== 'string' || typeof c.rt !== 'string' || !c.rt) return null
    if (typeof c.em !== 'number') return null
    return { v: 1, sub: c.sub, aud: c.aud, rt: c.rt, em: c.em }
  } catch {
    return null
  }
}

/** O Google devolve os escopos separados por espaço. */
export function temEscopoDrive(escopos: unknown): boolean {
  return typeof escopos === 'string' && escopos.split(/\s+/).includes(ESCOPO_DRIVE)
}
