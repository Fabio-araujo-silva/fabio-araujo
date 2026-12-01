import { describe, expect, it } from 'vitest'
import { texto, textoValido } from '../nucleo/textos.ts'

describe('texto', () => {
  it('string vale pras duas línguas', () => {
    expect(texto('Olá', 'pt')).toBe('Olá')
    expect(texto('Olá', 'en')).toBe('Olá')
  })

  it('objeto escolhe a língua', () => {
    expect(texto({ pt: 'Olá', en: 'Hi' }, 'en')).toBe('Hi')
    expect(texto({ pt: 'Olá', en: 'Hi' }, 'pt')).toBe('Olá')
  })
})

describe('textoValido', () => {
  it('aceita string não vazia e objeto pt/en', () => {
    expect(textoValido('a')).toBe(true)
    expect(textoValido({ pt: 'a', en: 'b' })).toBe(true)
  })

  it('recusa vazio, objeto incompleto e chave a mais', () => {
    expect(textoValido('  ')).toBe(false)
    expect(textoValido({ pt: 'a' })).toBe(false)
    expect(textoValido({ pt: 'a', en: '' })).toBe(false)
    expect(textoValido({ pt: 'a', en: 'b', es: 'c' })).toBe(false)
    expect(textoValido(null)).toBe(false)
    expect(textoValido(3)).toBe(false)
  })
})
