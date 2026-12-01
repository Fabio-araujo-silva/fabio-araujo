import { describe, expect, it } from 'vitest'
import type { DadosDaVitrine } from '../nucleo/vitrine.ts'
import { montarCabeca, preencher, sitemap } from '../scripts/prerender.ts'

const modelo = `<html><head><!--cabeca:inicio--><title>x</title><!--cabeca:fim--></head><body><div id="app"><!--app--></div></body></html>`

describe('preencher', () => {
  it('troca a cabeça e põe o corpo marcado como português', () => {
    const r = preencher(modelo, '<title>novo</title>', '<main>oi</main>')
    expect(r).toBe('<html><head><title>novo</title></head><body><div id="app" data-idioma="pt"><main>oi</main></div></body></html>')
  })

  it('reclama se o modelo perdeu os marcadores', () => {
    expect(() => preencher('<html></html>', '', '')).toThrow(/marcadores/)
  })
})

describe('montarCabeca', () => {
  const c = montarCabeca({
    titulo: 'Saideira · "Fabio"',
    descricao: 'a < b',
    url: 'https://x/saideira',
    imagem: 'https://x/capas/saideira.webp',
    jsonLd: { name: '</script><script>alert(1)</script>' },
  })

  it('escapa título e descrição', () => {
    expect(c).toContain('<title>Saideira · &quot;Fabio&quot;</title>')
    expect(c).toContain('content="a &lt; b"')
  })

  it('JSON-LD não deixa fechar a tag script', () => {
    expect(c).not.toContain('</script><script>')
    expect(c).toContain('\\u003c/script>')
  })

  it('tem cartão de compartilhamento', () => {
    expect(c).toContain('og:image')
    expect(c).toContain('twitter:card')
    expect(c).toContain('rel="canonical"')
  })
})

describe('sitemap', () => {
  it('lista a raiz e cada projeto', () => {
    const d = { hub: { url: 'https://h' }, projetos: [{ slug: 'a' }, { slug: 'b' }] } as unknown as DadosDaVitrine
    const s = sitemap(d)
    expect(s).toContain('<loc>https://h</loc>')
    expect(s).toContain('<loc>https://h/a</loc>')
    expect(s).toContain('<loc>https://h/b</loc>')
  })
})

describe('llmsTxt', () => {
  it('lista cada projeto com link e o contato', async () => {
    const { llmsTxt } = await import('../scripts/prerender.ts')
    const d = {
      hub: { nome: 'Fabio Araujo', url: 'https://h', github: 'https://g', linkedin: 'https://l', email: 'e@x' },
      projetos: [
        { slug: 'a', nome: 'A', url: 'https://a.app', frase: { pt: 'Faz A.', en: 'Does A.' }, stack: ['TS'], repo: null },
      ],
    } as unknown as DadosDaVitrine
    const t = llmsTxt(d)
    expect(t.startsWith('# Fabio Araujo')).toBe(true)
    expect(t).toContain('- [A](https://a.app): Faz A. Feito com TS.')
    expect(t).toContain('GitHub: https://g')
  })
})
