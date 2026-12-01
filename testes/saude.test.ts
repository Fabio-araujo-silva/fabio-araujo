import { describe, expect, it } from 'vitest'
import { checar, checarTodos } from '../nucleo/saude.ts'

function relogio(...tempos: number[]) {
  let i = 0
  return () => tempos[Math.min(i++, tempos.length - 1)]!
}

const resposta = (status: number) => (async () => new Response('ok', { status })) as unknown as typeof fetch

describe('checar', () => {
  it('sem url não checa', async () => {
    expect(await checar('x', undefined)).toEqual({ slug: 'x', estado: 'sem-checagem' })
  })

  it('2xx rápido = no ar, com tempo', async () => {
    const r = await checar('x', 'https://x', { fetch: resposta(200), agora: relogio(0, 120) })
    expect(r).toEqual({ slug: 'x', estado: 'no-ar', http: 200, ms: 120 })
  })

  it('2xx demorado = lento', async () => {
    const r = await checar('x', 'https://x', { fetch: resposta(200), agora: relogio(0, 4000) })
    expect(r.estado).toBe('lento')
  })

  it('5xx = fora', async () => {
    const r = await checar('x', 'https://x', { fetch: resposta(503), agora: relogio(0, 10) })
    expect(r).toMatchObject({ estado: 'fora', http: 503 })
  })

  it('erro de rede = fora', async () => {
    const quebra = (async () => {
      throw new TypeError('rede')
    }) as unknown as typeof fetch
    const r = await checar('x', 'https://x', { fetch: quebra, agora: relogio(0, 30) })
    expect(r).toEqual({ slug: 'x', estado: 'fora', ms: 30 })
  })
})

describe('checarTodos', () => {
  it('checa em paralelo e mantém a ordem', async () => {
    const r = await checarTodos([{ slug: 'a', url: 'https://a' }, { slug: 'b' }], { fetch: resposta(200) })
    expect(r.map((s) => [s.slug, s.estado])).toEqual([
      ['a', 'no-ar'],
      ['b', 'sem-checagem'],
    ])
  })
})
