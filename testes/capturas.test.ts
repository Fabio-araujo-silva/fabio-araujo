import { describe, expect, it } from 'vitest'
import { comCapa } from '../scripts/capturas.ts'

describe('comCapa', () => {
  it('põe a capa logo depois da cor, no mesmo recuo', () => {
    const antes = '{\n  "nome": "x",\n  "cor": "#ff4fd8",\n  "ordem": 1\n}\n'
    expect(comCapa(antes)).toBe('{\n  "nome": "x",\n  "cor": "#ff4fd8",\n  "capa": "capa.webp",\n  "ordem": 1\n}\n')
  })

  it('não mexe se já tem capa', () => {
    const j = '{\n  "cor": "#ffffff",\n  "capa": "outra.png"\n}'
    expect(comCapa(j)).toBe(j)
  })

  it('o resultado continua sendo JSON válido', () => {
    const antes = JSON.stringify({ nome: 'x', cor: '#123456', ordem: 2 }, null, 2)
    expect(JSON.parse(comCapa(antes))).toEqual({ nome: 'x', cor: '#123456', capa: 'capa.webp', ordem: 2 })
  })
})
