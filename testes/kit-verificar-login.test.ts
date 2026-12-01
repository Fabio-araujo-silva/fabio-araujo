import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { assinarToken, gerarChave, jwks, lerChave } from '../nucleo/login.ts'
// o kit é JS puro, pra ser copiado pros apps
// @ts-expect-error arquivo .mjs sem tipos
import { usuarioDoPedido, verificarToken } from '../kit/verificar-login.mjs'

const par = lerChave(gerarChave().pem)
const APP = 'https://ofensiva-fabio-araujo.vercel.app'
const agora = Math.floor(Date.now() / 1000)
const token = (aud = APP, exp = agora + 3600) =>
  assinarToken({ iss: 'https://fabio-araujo.vercel.app', aud, sub: 'google:1', email: 'a@b.c', nome: 'A', foto: null, iat: agora, exp, amr: 'google' }, par)

beforeAll(() => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(jwks(par)), { status: 200 }))
})
afterAll(() => vi.unstubAllGlobals())

describe('kit/verificar-login.mjs (o que os apps copiam)', () => {
  it('aceita token da vitrine pro app certo', async () => {
    expect(await verificarToken(token(), APP)).toMatchObject({ email: 'a@b.c', amr: 'google' })
    expect(await usuarioDoPedido(`Bearer ${token()}`, APP)).toMatchObject({ sub: 'google:1' })
  })

  it('recusa token de outro app, vencido e sem Bearer', async () => {
    await expect(verificarToken(token('https://outro.app'), APP)).rejects.toThrow(/público/)
    await expect(verificarToken(token(APP, agora - 10), APP)).rejects.toThrow(/vencido/)
    await expect(usuarioDoPedido(undefined, APP)).rejects.toThrow(/sem token/)
  })

  it('recusa token assinado por outra chave', async () => {
    const outra = lerChave(gerarChave().pem)
    const falso = assinarToken({ iss: 'https://fabio-araujo.vercel.app', aud: APP, sub: 'x', email: 'x', nome: null, foto: null, iat: agora, exp: agora + 60, amr: 'google' }, { ...outra, kid: par.kid })
    await expect(verificarToken(falso, APP)).rejects.toThrow(/assinatura/)
  })
})
