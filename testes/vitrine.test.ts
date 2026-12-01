import { describe, expect, it } from 'vitest'
import type { HubConfig, ProjetoResolvido } from '../nucleo/tipos.ts'
import { montarVitrine } from '../scripts/lib/vitrine.ts'

const hub = {
  nome: 'Fabio Araujo',
  url: 'https://fabio-araujo.vercel.app',
  github: 'g',
  linkedin: 'l',
  email: 'e',
  vercel: { time: 't', projeto: 'p' },
  subdominios: { modelo: '{slug}-x.vercel.app', dominioProprio: null },
} as HubConfig

const p = (extra: Partial<ProjetoResolvido> = {}) =>
  ({
    slug: 'saideira',
    nome: 'Saideira',
    frase: 'f',
    descricao: 'd',
    tipo: 'subdominio',
    subdominio: 'saideira',
    status: 'beta',
    ano: 2026,
    stack: ['TS'],
    cor: '#000000',
    ordem: 1,
    urlFinal: 'https://saideira-x.vercel.app',
    host: 'saideira-x.vercel.app',
    pastaLocal: '../saideira',
    deploy: { comandos: ['segredo'] },
    banco: { tipo: 'postgres', env: 'DATABASE_URL' },
    envs: [{ nome: 'ANTHROPIC_API_KEY', segredo: true, obrigatoria: true, descricao: 'x' }],
    ...extra,
  }) as ProjetoResolvido

describe('montarVitrine', () => {
  it('não vaza nada de operação pro navegador', () => {
    const v = JSON.stringify(montarVitrine(hub, [p()]))
    for (const proibido of ['pastaLocal', 'deploy', 'banco', 'envs', 'DATABASE_URL', 'ANTHROPIC', 'segredo', '"vercel"']) {
      expect(v).not.toContain(proibido)
    }
  })

  it('capa vira caminho público estável e repo privado some', () => {
    const v = montarVitrine(hub, [p({ capa: 'capa.webp', repo: { url: 'https://github.com/x/y', publico: false } })])
    expect(v.projetos[0]!.capa).toBe('/capas/saideira.webp')
    expect(v.projetos[0]!.repo).toBeNull()
  })

  it('repo público aparece e sem capa fica null', () => {
    const v = montarVitrine(hub, [p({ repo: { url: 'https://github.com/x/y', publico: true } })])
    expect(v.projetos[0]!.repo).toBe('https://github.com/x/y')
    expect(v.projetos[0]!.capa).toBeNull()
    expect(v.projetos[0]!.url).toBe('https://saideira-x.vercel.app')
  })
})
