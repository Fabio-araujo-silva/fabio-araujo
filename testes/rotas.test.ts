import { describe, expect, it } from 'vitest'
import { caminhoDo, comBusca, slugDoCaminho } from '../src/rotas.ts'

const slugs = new Set(['saideira', 'ninguem-sabe'])

describe('slugDoCaminho', () => {
  it('acha projeto conhecido, com ou sem barra', () => {
    expect(slugDoCaminho('/saideira', slugs)).toBe('saideira')
    expect(slugDoCaminho('/saideira/', slugs)).toBe('saideira')
    expect(slugDoCaminho('ninguem-sabe', slugs)).toBe('ninguem-sabe')
  })

  it('raiz, desconhecido e lixo dão null', () => {
    expect(slugDoCaminho('/', slugs)).toBeNull()
    expect(slugDoCaminho('/outro', slugs)).toBeNull()
    expect(slugDoCaminho('/%E0%A4%A', slugs)).toBeNull()
  })
})

describe('caminhoDo / comBusca', () => {
  it('monta o caminho', () => {
    expect(caminhoDo('saideira')).toBe('/saideira')
    expect(caminhoDo(null)).toBe('/')
  })

  it('leva só lang e modo junto', () => {
    expect(comBusca('/saideira', '?lang=en&utm=x&modo=leve')).toBe('/saideira?lang=en&modo=leve')
    expect(comBusca('/', '?utm=x')).toBe('/')
  })
})

describe('atalho', () => {
  it('monta o link curto /ir/<slug>', async () => {
    const { atalho } = await import('../src/folha.ts')
    expect(atalho('https://fabio-araujo.vercel.app', 'saideira')).toBe('https://fabio-araujo.vercel.app/ir/saideira')
  })
})
