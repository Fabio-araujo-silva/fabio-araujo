import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { validarProjeto } from '../nucleo/validar.ts'
import { montarNovo } from '../scripts/novo.ts'

const modelo = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'projetos', '_modelo', 'projeto.json'), 'utf8'))

describe('montarNovo', () => {
  it('projeto com subdomínio sai válido direto do modelo', () => {
    const p = montarNovo(modelo, { slug: 'pontusca', nome: 'Pontusca', sub: 'placar', pasta: '../pontusca' }, 6)
    expect(p).toMatchObject({ slug: 'pontusca', nome: 'Pontusca', subdominio: 'placar', ordem: 6, pastaLocal: '../pontusca' })
    expect(p.vercel).toEqual({ projeto: 'pontusca' })
    expect(validarProjeto(p, 'pontusca')).toEqual([])
  })

  it('--link vira tipo link, sem subdomínio nem vercel', () => {
    const p = montarNovo(modelo, { slug: 'externo', link: 'https://externo.app' }, 7)
    expect(p.tipo).toBe('link')
    expect(p.url).toBe('https://externo.app')
    expect(p).not.toHaveProperty('subdominio')
    expect(p).not.toHaveProperty('vercel')
    expect(validarProjeto(p, 'externo')).toEqual([])
  })

  it('sem pasta não leva deploy (que exige pastaLocal) e sem repo não leva repo', () => {
    const p = montarNovo(modelo, { slug: 'x' }, 1)
    expect(p).not.toHaveProperty('deploy')
    expect(p).not.toHaveProperty('repo')
    expect(validarProjeto(p, 'x')).toEqual([])
  })

  it('não altera o modelo', () => {
    montarNovo(modelo, { slug: 'y', nome: 'Y' }, 1)
    expect(modelo.slug).toBe('SLUG')
  })
})
