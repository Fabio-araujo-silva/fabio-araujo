import { describe, expect, it } from 'vitest'
import { assinarToken, b64url, gerarChave, lerChave } from '../nucleo/login.ts'
import { entrar, sair, voltaDoGoogle, type ConfigLogin, type Resposta } from '../nucleo/servico-login.ts'

// login que volta pra própria vitrine (o painel do dono, docs/ordem.md)
const HUB = 'https://fabio-araujo.vercel.app'
const PAINEL = `${HUB}/admin`
const c: ConfigLogin = {
  hub: HUB,
  clientId: 'cliente.apps.googleusercontent.com',
  clientSecret: 'segredo',
  chave: lerChave(gerarChave().pem),
  origens: new Set(['https://ofensiva-fabio-araujo.vercel.app']),
}
const agoraMs = 1_800_000_000_000
const agora = () => agoraMs
const seg = agoraMs / 1000

const cookies = (r: Resposta) => ([] as string[]).concat(r.headers['set-cookie'] ?? [])
const valor = (r: Resposta, nome: string) => {
  const linha = cookies(r).find((x) => x.startsWith(`${nome}=`))!
  return decodeURIComponent(linha.split(';')[0]!.slice(nome.length + 1))
}

const googleFalso = (async () => {
  const id = `x.${b64url(JSON.stringify({ iss: 'https://accounts.google.com', aud: c.clientId, sub: '777', email: 'araujo.fabio@usp.br', email_verified: true, name: 'Fabio', exp: seg + 300 }))}.y`
  return new Response(JSON.stringify({ id_token: id }), { status: 200 })
}) as unknown as typeof fetch

describe('login com volta pra própria vitrine', () => {
  it('sem sessão: vai pro Google e volta pro painel com o cookie, sem token no endereço', async () => {
    const ida = entrar({ url: `${HUB}/api/entrar?volta=${encodeURIComponent(PAINEL)}` }, c, { agora })
    expect(String(ida.headers.location)).toMatch(/^https:\/\/accounts\.google\.com\//)
    const state = new URL(String(ida.headers.location)).searchParams.get('state')
    const volta = await voltaDoGoogle(
      { url: `${HUB}/api/entrar/google?code=abc&state=${state}`, cookie: `fa_oauth=${encodeURIComponent(valor(ida, 'fa_oauth'))}` },
      c,
      { agora, fetch: googleFalso },
    )
    expect(volta.status).toBe(302)
    expect(volta.headers.location).toBe(PAINEL)
    expect(cookies(volta).some((x) => x.startsWith('fa_sessao=') && x.includes('HttpOnly'))).toBe(true)
  })

  it('com sessão: volta na hora, também sem token', () => {
    const t = assinarToken(
      { sub: 'google:777', email: 'araujo.fabio@usp.br', nome: 'Fabio', foto: null, iss: HUB, aud: HUB, iat: seg, exp: seg + 3600, amr: 'google' },
      c.chave,
    )
    const r = entrar({ url: `${HUB}/api/entrar?volta=${encodeURIComponent(PAINEL)}`, cookie: `fa_sessao=${encodeURIComponent(t)}` }, c, { agora })
    expect(r.headers.location).toBe(PAINEL)
  })

  it('apps continuam recebendo o token; a vitrine não entra na lista do Drive', () => {
    const t = assinarToken(
      { sub: 'google:777', email: 'a@b.c', nome: null, foto: null, iss: HUB, aud: HUB, iat: seg, exp: seg + 3600, amr: 'google' },
      c.chave,
    )
    const app = entrar({ url: `${HUB}/api/entrar?volta=https://ofensiva-fabio-araujo.vercel.app/`, cookie: `fa_sessao=${encodeURIComponent(t)}` }, c, { agora })
    expect(String(app.headers.location)).toContain('#fa_login=')
    expect(entrar({ url: `${HUB}/api/entrar?drive=1&volta=${encodeURIComponent(PAINEL)}` }, c, { agora }).status).toBe(400)
  })

  it('sair pode voltar pro painel', () => {
    expect(sair({ url: `${HUB}/api/sair?volta=${encodeURIComponent(PAINEL)}` }, c).headers.location).toBe(PAINEL)
  })
})
