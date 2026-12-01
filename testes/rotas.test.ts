import { describe, expect, it } from 'vitest'
import { caminhoDo, comBusca, slugDoCaminho } from '../src/rotas.ts'

const slugs = new Set(['danfe', 'ninguem-sabe'])

describe('slugDoCaminho', () => {
  it('acha projeto conhecido, com ou sem barra', () => {
    expect(slugDoCaminho('/danfe', slugs)).toBe('danfe')
    expect(slugDoCaminho('/danfe/', slugs)).toBe('danfe')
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
    expect(caminhoDo('danfe')).toBe('/danfe')
    expect(caminhoDo(null)).toBe('/')
  })

  it('leva só lang e modo junto', () => {
    expect(comBusca('/danfe', '?lang=en&utm=x&modo=leve')).toBe('/danfe?lang=en&modo=leve')
    expect(comBusca('/', '?utm=x')).toBe('/')
  })
})

describe('atalho', () => {
  it('monta o link curto /ir/<slug>', async () => {
    const { atalho } = await import('../src/folha.ts')
    expect(atalho('https://fabio-araujo.vercel.app', 'danfe')).toBe('https://fabio-araujo.vercel.app/ir/danfe')
  })
})
