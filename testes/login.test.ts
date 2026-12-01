import { describe, expect, it } from 'vitest'
import {
  abrirSelo,
  assinarToken,
  b64url,
  desafioPkce,
  gerarChave,
  jwks,
  lerChave,
  lerCookies,
  lerIdTokenGoogle,
  segredoDosSelos,
  selar,
  TokenInvalido,
  verificarToken,
  voltaPermitida,
  type DadosDoToken,
} from '../nucleo/login.ts'

const { pem } = gerarChave()
const par = lerChave(pem)
const agora = 1_800_000_000
const dados = (extra: Partial<DadosDoToken> = {}): DadosDoToken => ({
  iss: 'https://fabio-araujo.vercel.app',
  aud: 'https://ofensiva-fabio-araujo.vercel.app',
  sub: 'google:123',
  email: 'a@b.c',
  nome: 'A',
  foto: null,
  iat: agora,
  exp: agora + 3600,
  amr: 'google',
  ...extra,
})
const esperado = { iss: 'https://fabio-araujo.vercel.app', aud: 'https://ofensiva-fabio-araujo.vercel.app', agora: agora + 10 }

describe('chaves', () => {
  it('lê PEM direto ou em base64 de uma linha, com o mesmo kid', () => {
    expect(lerChave(Buffer.from(pem).toString('base64')).kid).toBe(par.kid)
  })

  it('JWKS publica só a parte pública', () => {
    const j = jwks(par)
    expect(j.keys[0]).toMatchObject({ kty: 'OKP', crv: 'Ed25519', alg: 'EdDSA', kid: par.kid })
    expect(JSON.stringify(j)).not.toContain('"d"')
  })
})

describe('token', () => {
  it('assina e confere', () => {
    const t = assinarToken(dados(), par)
    expect(verificarToken(t, par.publica, esperado)).toMatchObject({ email: 'a@b.c', amr: 'google' })
  })

  it('recusa outro público, outro emissor, vencido e adulterado', () => {
    const t = assinarToken(dados(), par)
    expect(() => verificarToken(t, par.publica, { ...esperado, aud: 'https://outro.app' })).toThrow(TokenInvalido)
    expect(() => verificarToken(t, par.publica, { ...esperado, iss: 'https://x' })).toThrow(/emissor/)
    expect(() => verificarToken(t, par.publica, { ...esperado, agora: agora + 7200 })).toThrow(/vencido/)
    const [c, , a] = t.split('.')
    const falso = `${c}.${b64url(JSON.stringify(dados({ email: 'eu@admin' })))}.${a}`
    expect(() => verificarToken(falso, par.publica, esperado)).toThrow(/assinatura/)
  })

  it('recusa chave de outra vitrine e alg diferente', () => {
    const outra = lerChave(gerarChave().pem)
    expect(() => verificarToken(assinarToken(dados(), outra), par.publica, esperado)).toThrow(/assinatura/)
    const t = assinarToken(dados(), par).split('.')
    const none = `${b64url(JSON.stringify({ alg: 'none' }))}.${t[1]}.`
    expect(() => verificarToken(none, par.publica, esperado)).toThrow(/algoritmo/)
  })
})

describe('voltaPermitida', () => {
  const origens = new Set(['https://ofensiva-fabio-araujo.vercel.app'])

  it('aceita origem da lista e tira o fragmento', () => {
    expect(voltaPermitida('https://ofensiva-fabio-araujo.vercel.app/hoje?x=1#velho', origens)).toEqual({
      url: 'https://ofensiva-fabio-araujo.vercel.app/hoje?x=1',
      origem: 'https://ofensiva-fabio-araujo.vercel.app',
    })
  })

  it('aceita localhost em http (desenvolvimento)', () => {
    expect(voltaPermitida('http://localhost:4848/', origens)?.origem).toBe('http://localhost:4848')
  })

  it('recusa site de fora, http de fora, javascript:, credenciais e lixo', () => {
    for (const ruim of [
      'https://malvado.com/',
      'http://ofensiva-fabio-araujo.vercel.app/',
      'https://ofensiva-fabio-araujo.vercel.app.malvado.com/',
      'javascript:alert(1)',
      'https://user:senha@ofensiva-fabio-araujo.vercel.app/',
      '//malvado.com',
      '',
      null,
    ]) {
      expect(voltaPermitida(ruim, origens)).toBeNull()
    }
  })
})

describe('selos e PKCE', () => {
  const segredo = segredoDosSelos(par)

  it('selo abre com o segredo certo e não abre adulterado', () => {
    const s = selar({ v: 'x', n: 1 }, segredo)
    expect(abrirSelo(s, segredo)).toEqual({ v: 'x', n: 1 })
    expect(abrirSelo(s.replace(/^./, 'A'), segredo)).toBeNull()
    expect(abrirSelo(s, 'outro')).toBeNull()
    expect(abrirSelo(undefined, segredo)).toBeNull()
  })

  it('desafio PKCE é o SHA-256 em base64url (exemplo da RFC 7636)', () => {
    expect(desafioPkce('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  })
})

describe('lerIdTokenGoogle', () => {
  const idToken = (p: object) => `x.${b64url(JSON.stringify(p))}.y`
  const bom = { iss: 'https://accounts.google.com', aud: 'cliente', sub: '42', email: 'Fabio@USP.br', email_verified: true, name: 'Fabio', exp: agora + 100 }

  it('vira usuário com sub prefixado e e-mail minúsculo', () => {
    expect(lerIdTokenGoogle(idToken(bom), 'cliente', agora)).toEqual({ sub: 'google:42', email: 'fabio@usp.br', nome: 'Fabio', foto: null })
  })

  it('recusa outro cliente, e-mail não verificado e vencido', () => {
    expect(() => lerIdTokenGoogle(idToken(bom), 'outro', agora)).toThrow()
    expect(() => lerIdTokenGoogle(idToken({ ...bom, email_verified: false }), 'cliente', agora)).toThrow()
    expect(() => lerIdTokenGoogle(idToken(bom), 'cliente', agora + 1000)).toThrow()
  })
})

describe('cookies', () => {
  it('lê o cabeçalho Cookie', () => {
    expect(lerCookies('a=1; fa_sessao=x%3Dy;b')).toEqual({ a: '1', fa_sessao: 'x=y' })
  })
})
