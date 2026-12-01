import { describe, expect, it } from 'vitest'
import { ehSoftware, mediana } from '../src/desempenho.ts'

describe('ehSoftware', () => {
  it('reconhece renderizadores sem placa de vídeo', () => {
    for (const nome of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'sem-webgl',
    ]) {
      expect(ehSoftware(nome)).toBe(true)
    }
  })

  it('placa de verdade não é software', () => {
    expect(ehSoftware('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe(false)
    expect(ehSoftware('Apple M2')).toBe(false)
    expect(ehSoftware('')).toBe(false)
  })
})

describe('mediana', () => {
  it('ímpar, par e vazio', () => {
    expect(mediana([16, 17, 40])).toBe(17)
    expect(mediana([10, 20, 30, 40])).toBe(25)
    expect(mediana([])).toBe(0)
  })

  it('um quadro travado não muda a decisão', () => {
    expect(mediana([16, 16, 17, 16, 250, 16, 17])).toBe(16)
  })
})
