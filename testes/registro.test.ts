import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lerRegistro } from '../scripts/lib/registro.ts'

function montar(projetos: Record<string, unknown>, extras: Record<string, string> = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'hub-'))
  writeFileSync(
    join(raiz, 'hub.config.json'),
    JSON.stringify({
      nome: 'Fabio Araujo',
      url: 'https://fabio-araujo.vercel.app',
      vercel: { time: 'fabio-410b', projeto: 'fabio-araujo' },
      subdominios: { modelo: '{slug}-fabio-araujo.vercel.app', dominioProprio: null },
      github: 'https://github.com/x',
      linkedin: 'https://linkedin.com/in/x',
      email: 'a@b.c',
    }),
  )
  for (const [pasta, conteudo] of Object.entries(projetos)) {
    mkdirSync(join(raiz, 'projetos', pasta), { recursive: true })
    if (conteudo !== undefined) {
      writeFileSync(
        join(raiz, 'projetos', pasta, 'projeto.json'),
        typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo),
      )
    }
  }
  for (const [caminho, conteudo] of Object.entries(extras)) writeFileSync(join(raiz, caminho), conteudo)
  return raiz
}

const projeto = (slug: string, ordem: number, extra: Record<string, unknown> = {}) => ({
  slug,
  nome: slug.toUpperCase(),
  frase: 'f',
  descricao: 'd',
  tipo: 'subdominio',
  subdominio: slug,
  vercel: { projeto: slug },
  status: 'no-ar',
  ano: 2026,
  stack: ['TS'],
  cor: '#123456',
  ordem,
  ...extra,
})

describe('lerRegistro', () => {
  it('lê, resolve endereço e ordena', () => {
    const raiz = montar({ b: projeto('b', 2), a: projeto('a', 1) })
    const { projetos, problemas } = lerRegistro(raiz)
    expect(problemas.size).toBe(0)
    expect(projetos.map((p) => p.slug)).toEqual(['a', 'b'])
    expect(projetos[0]!.urlFinal).toBe('https://a-fabio-araujo.vercel.app')
    expect(projetos[0]!.host).toBe('a-fabio-araujo.vercel.app')
  })

  it('ignora pastas que começam com _ (modelos) e ponto', () => {
    const raiz = montar({ _modelo: projeto('_modelo', 1), a: projeto('a', 1) })
    expect(lerRegistro(raiz).projetos).toHaveLength(1)
  })

  it('aponta pasta sem projeto.json, JSON quebrado e capa que não existe', () => {
    const raiz = montar({ vazia: undefined, quebrado: '{ nao é json', semcapa: projeto('semcapa', 1, { capa: 'capa.webp' }) })
    const { problemas, projetos } = lerRegistro(raiz)
    expect(projetos).toHaveLength(0)
    expect([...problemas.keys()].sort()).toEqual(['quebrado', 'semcapa', 'vazia'])
  })

  it('aponta subdomínio repetido entre projetos', () => {
    const raiz = montar({ a: projeto('a', 1, { subdominio: 'x' }), b: projeto('b', 2, { subdominio: 'x' }) })
    expect(lerRegistro(raiz).problemas.get('*')).toHaveLength(1)
  })
})

describe('hub.config.json', () => {
  it('problema no hub aparece junto com os dos projetos', () => {
    const raiz = montar({ a: projeto('a', 1) })
    writeFileSync(
      join(raiz, 'hub.config.json'),
      JSON.stringify({ subdominios: { modelo: 'sem-slug.vercel.app', dominioProprio: null } }),
    )
    expect(lerRegistro(raiz).problemas.has('../hub.config.json')).toBe(true)
  })
})
