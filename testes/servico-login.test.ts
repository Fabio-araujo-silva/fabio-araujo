import { describe, expect, it } from 'vitest'
import { b64url, desafioPkce, gerarChave, lerChave, verificarToken } from '../nucleo/login.ts'
import { chavePublica, entrar, sair, voltaDoGoogle, type ConfigLogin, type Resposta } from '../nucleo/servico-login.ts'

const HUB = 'https://fabio-araujo.vercel.app'
const APP = 'https://ofensiva-fabio-araujo.vercel.app'
const c: ConfigLogin = {
  hub: HUB,
  clientId: 'cliente.apps.googleusercontent.com',
  clientSecret: 'segredo',
  chave: lerChave(gerarChave().pem),
  origens: new Set([APP]),
}
const agora = () => 1_800_000_000_000

const cookiesDe = (r: Resposta) => ([] as string[]).concat(r.headers['set-cookie'] ?? [])
const valorDoCookie = (r: Resposta, nome: string) => {
  const linha = cookiesDe(r).find((x) => x.startsWith(`${nome}=`))!
  return decodeURIComponent(linha.split(';')[0]!.slice(nome.length + 1))
}
const tokenDaVolta = (r: Resposta) => new URL(String(r.headers.location)).hash.replace('#fa_login=', '')

function googleFalso(email = 'araujo.fabio@usp.br', verificado = true) {
  const pedidos: URLSearchParams[] = []
  const f = (async (_url: string, init: RequestInit) => {
    pedidos.push(new URLSearchParams(String(init.body)))
    const id = `x.${b64url(JSON.stringify({ iss: 'https://accounts.google.com', aud: c.clientId, sub: '777', email, email_verified: verificado, name: 'Fabio', exp: 1_800_000_000 + 300 }))}.y`
    return new Response(JSON.stringify({ id_token: id }), { status: 200 })
  }) as unknown as typeof fetch
  return { f, pedidos }
}

async function loginCompleto(volta = `${APP}/hoje`) {
  const ida = entrar({ url: `${HUB}/api/entrar?volta=${encodeURIComponent(volta)}` }, c, { agora })
  const google = new URL(String(ida.headers.location))
  const estado = valorDoCookie(ida, 'fa_oauth')
  const g = googleFalso()
  const volta2 = await voltaDoGoogle(
    { url: `${HUB}/api/entrar/google?code=abc&state=${google.searchParams.get('state')}`, cookie: `fa_oauth=${encodeURIComponent(estado)}` },
    c,
    { agora, fetch: g.f },
  )
  return { ida, google, volta2, g }
}

describe('entrar', () => {
  it('vai pro Google com PKCE, estado e o redirect certo', () => {
    const { ida, google } = { ida: entrar({ url: `${HUB}/api/entrar?volta=${APP}/` }, c, { agora }), google: null }
    const u = new URL(String(ida.headers.location))
    void google
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(u.searchParams.get('redirect_uri')).toBe(`${HUB}/api/entrar/google`)
    expect(u.searchParams.get('code_challenge_method')).toBe('S256')
    expect(u.searchParams.get('scope')).toBe('openid email profile')
    expect(cookiesDe(ida)[0]).toMatch(/^fa_oauth=.*HttpOnly; Secure; SameSite=Lax/)
  })

  it('recusa volta pra site que não está na lista', () => {
    expect(entrar({ url: `${HUB}/api/entrar?volta=https://malvado.com/` }, c, { agora }).status).toBe(400)
  })
})

describe('fluxo completo', () => {
  it('Google → token pro app (aud = origem do app) e sessão da vitrine', async () => {
    const { volta2, g, google } = await loginCompleto()
    expect(volta2.status).toBe(302)
    expect(String(volta2.headers.location)).toMatch(new RegExp(`^${APP}/hoje#fa_login=`))
    const d = verificarToken(tokenDaVolta(volta2), c.chave.publica, { iss: HUB, aud: APP, agora: 1_800_000_010 })
    expect(d).toMatchObject({ email: 'araujo.fabio@usp.br', sub: 'google:777', amr: 'google' })
    // o verificador PKCE mandado ao Google bate com o desafio da ida
    expect(desafioPkce(g.pedidos[0]!.get('code_verifier')!)).toBe(google.searchParams.get('code_challenge'))
    expect(g.pedidos[0]!.get('client_secret')).toBe('segredo')
    expect(cookiesDe(volta2).some((x) => x.startsWith('fa_sessao=') && x.includes('Max-Age=2592000'))).toBe(true)
  })

  it('com a sessão da vitrine, o próximo app entra sem passar pelo Google', async () => {
    const { volta2 } = await loginCompleto()
    const sessao = valorDoCookie(volta2, 'fa_sessao')
    const r = entrar({ url: `${HUB}/api/entrar?volta=${APP}/`, cookie: `fa_sessao=${encodeURIComponent(sessao)}` }, c, { agora })
    expect(String(r.headers.location)).toMatch(new RegExp(`^${APP}/#fa_login=`))
    expect(verificarToken(tokenDaVolta(r), c.chave.publica, { iss: HUB, aud: APP, agora: 1_800_000_010 }).amr).toBe('sessao')
  })

  it('?trocar=1 ignora a sessão e vai pro Google (trocar de conta)', async () => {
    const { volta2 } = await loginCompleto()
    const sessao = valorDoCookie(volta2, 'fa_sessao')
    const r = entrar({ url: `${HUB}/api/entrar?trocar=1&volta=${APP}/`, cookie: `fa_sessao=${encodeURIComponent(sessao)}` }, c, { agora })
    expect(String(r.headers.location)).toMatch(/^https:\/\/accounts\.google\.com/)
  })

  it('estado trocado ou sem cookie é recusado (CSRF)', async () => {
    const ida = entrar({ url: `${HUB}/api/entrar?volta=${APP}/` }, c, { agora })
    const estado = valorDoCookie(ida, 'fa_oauth')
    const outro = await voltaDoGoogle({ url: `${HUB}/api/entrar/google?code=abc&state=outro`, cookie: `fa_oauth=${encodeURIComponent(estado)}` }, c, { agora, fetch: googleFalso().f })
    expect(outro.status).toBe(400)
    const semCookie = await voltaDoGoogle({ url: `${HUB}/api/entrar/google?code=abc&state=x` }, c, { agora, fetch: googleFalso().f })
    expect(semCookie.status).toBe(400)
  })

  it('e-mail não verificado no Google não entra', async () => {
    const ida = entrar({ url: `${HUB}/api/entrar?volta=${APP}/` }, c, { agora })
    const state = new URL(String(ida.headers.location)).searchParams.get('state')
    const r = await voltaDoGoogle(
      { url: `${HUB}/api/entrar/google?code=abc&state=${state}`, cookie: `fa_oauth=${encodeURIComponent(valorDoCookie(ida, 'fa_oauth'))}` },
      c,
      { agora, fetch: googleFalso('x@y.z', false).f },
    )
    expect(r.status).toBe(502)
  })

  it('cancelar no Google volta pro app avisando', async () => {
    const ida = entrar({ url: `${HUB}/api/entrar?volta=${APP}/` }, c, { agora })
    const r = await voltaDoGoogle({ url: `${HUB}/api/entrar/google?error=access_denied`, cookie: `fa_oauth=${encodeURIComponent(valorDoCookie(ida, 'fa_oauth'))}` }, c, { agora })
    expect(String(r.headers.location)).toBe(`${APP}/#fa_login_erro=cancelado`)
  })
})

describe('sair e chave pública', () => {
  it('sair apaga a sessão e volta pro app', () => {
    const r = sair({ url: `${HUB}/api/sair?volta=${APP}/` }, c)
    expect(r.headers.location).toBe(`${APP}/`)
    expect(cookiesDe(r)[0]).toMatch(/^fa_sessao=; .*Max-Age=0/)
  })

  it('jwks com CORS liberado', () => {
    const r = chavePublica(c)
    expect(r.headers['access-control-allow-origin']).toBe('*')
    expect(JSON.parse(r.corpo!).keys[0].kid).toBe(c.chave.kid)
  })
})
