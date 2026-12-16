import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  aplicarOrdem,
  conferirNovaOrdem,
  juntarComOArquivo,
  lerListaDaOrdem,
  quantosGrandes,
  textoDaOrdem,
} from '../nucleo/ordem.ts'
import { lerRegistro } from '../scripts/lib/registro.ts'

const s = (...slugs: string[]) => slugs.map((slug) => ({ slug }))

describe('ordem.json', () => {
  it('ida e volta do arquivo, sem repetidos', () => {
    expect(lerListaDaOrdem(textoDaOrdem(['b', 'a']))).toEqual(['b', 'a'])
    expect(lerListaDaOrdem('{"ordem":["a","b","a"]}')).toEqual(['a', 'b'])
    expect(textoDaOrdem(['a']).endsWith('\n')).toBe(true)
  })

  it('formato errado vira erro com o nome do arquivo', () => {
    expect(() => lerListaDaOrdem('{ nao')).toThrow(/projetos\/ordem\.json: JSON inválido/)
    expect(() => lerListaDaOrdem('{"ordem":"a"}')).toThrow(/esperava/)
    expect(() => lerListaDaOrdem('{"ordem":[1]}')).toThrow(/esperava/)
  })
})

describe('aplicarOrdem', () => {
  it('segue a lista; quem não está nela vai pro fim, na ordem de antes', () => {
    expect(aplicarOrdem(s('a', 'b', 'c', 'd'), ['c', 'a']).map((x) => x.slug)).toEqual(['c', 'a', 'b', 'd'])
  })

  it('slug da lista que não existe é ignorado', () => {
    expect(aplicarOrdem(s('a', 'b'), ['sumiu', 'b']).map((x) => x.slug)).toEqual(['b', 'a'])
  })

  it('não mexe no array de entrada', () => {
    const itens = s('a', 'b')
    aplicarOrdem(itens, ['b'])
    expect(itens.map((x) => x.slug)).toEqual(['a', 'b'])
  })
})

describe('conferirNovaOrdem', () => {
  const noAr = ['a', 'b', 'c']
  it('aceita uma permutação dos projetos no ar', () => {
    expect(conferirNovaOrdem(['c', 'a', 'b'], noAr)).toEqual({ ok: true, lista: ['c', 'a', 'b'] })
  })

  it('recusa formato errado, desconhecido, repetido e faltando', () => {
    expect(conferirNovaOrdem('a,b,c', noAr).ok).toBe(false)
    expect(conferirNovaOrdem(['a', 'b', 'c', 'x'], noAr)).toEqual({ ok: false, erro: 'Projeto desconhecido: x.' })
    expect(conferirNovaOrdem(['a', 'a', 'b', 'c'], noAr)).toEqual({ ok: false, erro: 'Tem projeto repetido na lista.' })
    expect(conferirNovaOrdem(['a', 'b'], noAr)).toEqual({ ok: false, erro: 'Faltou: c.' })
  })
})

describe('juntarComOArquivo', () => {
  it('guarda no fim quem está no arquivo mas ainda não está no ar', () => {
    expect(juntarComOArquivo(['b', 'a'], ['a', 'novo', 'b'])).toEqual(['b', 'a', 'novo'])
  })
})

describe('quantosGrandes (mesma regra do cartao.css)', () => {
  it.each([
    [18, 0],
    [17, 2],
    [19, 4],
    [4, 4],
    [2, 2],
    [1, 1],
    [3, 0],
  ])('%i projetos → %i grandes', (n, grandes) => {
    expect(quantosGrandes(n)).toBe(grandes)
  })
})

describe('lerRegistro com projetos/ordem.json', () => {
  function montar(ordem?: string) {
    const raiz = mkdtempSync(join(tmpdir(), 'hub-ordem-'))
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
    const projeto = (slug: string, ordem: number) => ({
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
    })
    for (const [slug, ordem] of [
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ] as const) {
      mkdirSync(join(raiz, 'projetos', slug), { recursive: true })
      writeFileSync(join(raiz, 'projetos', slug, 'projeto.json'), JSON.stringify(projeto(slug, ordem)))
    }
    if (ordem !== undefined) writeFileSync(join(raiz, 'projetos', 'ordem.json'), ordem)
    return raiz
  }

  it('sem o arquivo, vale o campo ordem', () => {
    expect(lerRegistro(montar()).projetos.map((p) => p.slug)).toEqual(['a', 'b', 'c'])
  })

  it('com o arquivo, vale a lista (e o arquivo não é lido como projeto)', () => {
    const { projetos, problemas } = lerRegistro(montar(textoDaOrdem(['c', 'a'])))
    expect(problemas.size).toBe(0)
    expect(projetos.map((p) => p.slug)).toEqual(['c', 'a', 'b'])
  })

  it('arquivo estragado é problema (o build para e diz qual)', () => {
    const { problemas } = lerRegistro(montar('{ nao'))
    expect(problemas.get('ordem.json')?.[0]?.mensagem).toMatch(/JSON inválido/)
  })
})
