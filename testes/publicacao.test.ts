import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { HubConfig, Projeto } from '../nucleo/tipos.ts'
import { copiarSemIgnorados, planoDePublicacao, vercelJsonEstatico } from '../scripts/lib/publicacao.ts'

const hub = {
  vercel: { time: 'fabio-410b', projeto: 'fabio-araujo' },
  subdominios: { modelo: '{slug}-fabio-araujo.vercel.app', dominioProprio: null },
} as HubConfig

const base = {
  slug: 'x',
  tipo: 'subdominio',
  subdominio: 'x',
  vercel: { projeto: 'proj-x' },
  pastaLocal: '../x',
} as Projeto

describe('planoDePublicacao', () => {
  it('comandos rodam na pasta do projeto e depois liga o subdomínio', () => {
    const plano = planoDePublicacao({ ...base, deploy: { comandos: ['npm run build', 'npx vercel deploy'] } }, hub, '/hub')
    expect(plano.map((p) => p.tipo)).toEqual(['rodar', 'rodar', 'subdominio'])
    expect(plano[0]).toMatchObject({ comando: 'npm run build' })
    expect((plano[0] as { pasta: string }).pasta.replaceAll('\\', '/')).toMatch(/\/x$/)
  })

  it('site estático: copia pro palco, escreve vercel.json, linka e publica com o time do hub', () => {
    const plano = planoDePublicacao({ ...base, deploy: { pastaEstatica: 'web', ignorar: ['teste'] } }, hub, '/hub')
    expect(plano.map((p) => p.tipo)).toEqual(['copiar', 'escrever', 'rodar', 'rodar', 'subdominio'])
    const copiar = plano[0] as Extract<(typeof plano)[number], { tipo: 'copiar' }>
    expect(copiar.para.replaceAll('\\', '/')).toMatch(/\.publicacoes\/x$/)
    expect(copiar.ignorar).toEqual(expect.arrayContaining(['.git', 'node_modules', '.env', 'teste']))
    expect(plano[2]).toMatchObject({ comando: 'npx vercel link --yes --project proj-x --scope fabio-410b' })
    expect(plano[3]).toMatchObject({ comando: 'npx vercel deploy --prod --yes --scope fabio-410b' })
  })

  it('link não liga subdomínio', () => {
    const plano = planoDePublicacao({ ...base, tipo: 'link', deploy: { comandos: ['git push'] } }, hub, '/hub')
    expect(plano.map((p) => p.tipo)).toEqual(['rodar'])
  })

  it('sem deploy ou sem pastaLocal é erro claro', () => {
    expect(() => planoDePublicacao(base, hub, '/hub')).toThrow(/deploy/)
    expect(() => planoDePublicacao({ ...base, pastaLocal: undefined, deploy: { comandos: [] } }, hub, '/hub')).toThrow(/pastaLocal/)
  })
})

describe('copiarSemIgnorados', () => {
  it('copia tudo menos os nomes ignorados, em qualquer nível', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'pub-'))
    const de = join(raiz, 'web')
    mkdirSync(join(de, 'js'), { recursive: true })
    mkdirSync(join(de, 'teste'), { recursive: true })
    writeFileSync(join(de, 'index.html'), 'oi')
    writeFileSync(join(de, 'js', 'app.js'), '1')
    writeFileSync(join(de, 'js', '.env'), 'SEGREDO=1')
    writeFileSync(join(de, 'teste', 'x.txt'), 'x')
    const para = join(raiz, 'palco')
    copiarSemIgnorados(de, para, ['teste', '.env'])
    expect(existsSync(join(para, 'index.html'))).toBe(true)
    expect(existsSync(join(para, 'js', 'app.js'))).toBe(true)
    expect(existsSync(join(para, 'js', '.env'))).toBe(false)
    expect(existsSync(join(para, 'teste'))).toBe(false)
  })
})

describe('vercelJsonEstatico', () => {
  it('é JSON válido de site sem build', () => {
    const j = JSON.parse(vercelJsonEstatico())
    expect(j.framework).toBeNull()
    expect(j.outputDirectory).toBe('.')
    expect(j.headers.length).toBeGreaterThan(0)
  })
})

describe('site estático com extras e preparar', () => {
  it('copia os extras por cima e roda o preparar no palco, com ORIGEM', () => {
    const plano = planoDePublicacao(
      { ...base, deploy: { pastaEstatica: '.', extras: 'extras', preparar: ['python gerar.py'] } },
      hub,
      '/hub',
    )
    expect(plano.map((p) => p.tipo)).toEqual(['copiar', 'copiar', 'rodar', 'escrever', 'rodar', 'rodar', 'subdominio'])
    const extras = plano[1] as Extract<(typeof plano)[number], { tipo: 'copiar' }>
    expect(extras.porCima).toBe(true)
    expect(extras.de.replaceAll('\\', '/')).toMatch(/projetos\/x\/extras$/)
    const preparar = plano[2] as Extract<(typeof plano)[number], { tipo: 'rodar' }>
    expect(preparar.comando).toBe('python gerar.py')
    expect(preparar.pasta.replaceAll('\\', '/')).toMatch(/\.publicacoes\/x$/)
    expect(preparar.env?.ORIGEM?.replaceAll('\\', '/')).toMatch(/\/x$/)
  })

  it('por cima não apaga o que já estava no palco', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'pub-'))
    mkdirSync(join(raiz, 'palco'))
    writeFileSync(join(raiz, 'palco', 'index.html'), 'oi')
    mkdirSync(join(raiz, 'extras', 'api'), { recursive: true })
    writeFileSync(join(raiz, 'extras', 'api', 'f.js'), '1')
    copiarSemIgnorados(join(raiz, 'extras'), join(raiz, 'palco'), [], true)
    expect(existsSync(join(raiz, 'palco', 'index.html'))).toBe(true)
    expect(existsSync(join(raiz, 'palco', 'api', 'f.js'))).toBe(true)
  })
})

describe('reescritas', () => {
  it('a raiz sempre vai pro index.html e as do manifesto entram depois', () => {
    const j = JSON.parse(vercelJsonEstatico([{ de: '/api/config', para: '/dados/config.json' }]))
    expect(j.rewrites).toEqual([
      { source: '/', destination: '/index.html' },
      { source: '/api/config', destination: '/dados/config.json' },
    ])
  })
})
