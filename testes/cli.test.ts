import { describe, expect, it } from 'vitest'
import { lerArgs } from '../scripts/lib/cli.ts'

describe('lerArgs', () => {
  it('separa soltos, opções com valor e flags', () => {
    const a = lerArgs(['saideira', '--dry', '--slug', 'x', '--cor=#fff', 'passinho'])
    expect(a.soltos).toEqual(['saideira', 'passinho'])
    expect(a.opcoes.get('dry')).toBe(true)
    expect(a.opcoes.get('slug')).toBe('x')
    expect(a.opcoes.get('cor')).toBe('#fff')
  })

  it('flag no fim vira true', () => {
    expect(lerArgs(['--sim']).opcoes.get('sim')).toBe(true)
  })
})
