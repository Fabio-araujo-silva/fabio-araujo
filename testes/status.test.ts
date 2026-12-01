import { describe, expect, it } from 'vitest'
import { buscarStatus, contarNoAr } from '../src/status.ts'

describe('contarNoAr', () => {
  it('conta no ar e lento, não conta fora nem sem checagem', () => {
    expect(
      contarNoAr([
        { slug: 'a', estado: 'no-ar' },
        { slug: 'b', estado: 'lento' },
        { slug: 'c', estado: 'fora' },
        { slug: 'd', estado: 'sem-checagem' },
      ]),
    ).toBe(2)
  })
})

describe('buscarStatus', () => {
  it('devolve a resposta quando dá certo', async () => {
    const corpo = { atualizadoEm: 'x', projetos: [{ slug: 'a', estado: 'no-ar' }] }
    const f = (async () => new Response(JSON.stringify(corpo), { status: 200 })) as unknown as typeof fetch
    expect(await buscarStatus(f)).toEqual(corpo)
  })

  it('erro HTTP ou de rede vira null (a página não quebra)', async () => {
    const http500 = (async () => new Response('x', { status: 500 })) as unknown as typeof fetch
    const rede = (async () => {
      throw new TypeError('offline')
    }) as unknown as typeof fetch
    expect(await buscarStatus(http500)).toBeNull()
    expect(await buscarStatus(rede)).toBeNull()
  })
})
