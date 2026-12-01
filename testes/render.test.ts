import { describe, expect, it } from 'vitest'
import type { DadosDaVitrine, ProjetoNaVitrine } from '../nucleo/vitrine.ts'
import { folha, pagina } from '../src/render.ts'

const projeto = (slug: string, extra: Partial<ProjetoNaVitrine> = {}): ProjetoNaVitrine => ({
  slug,
  nome: slug.toUpperCase(),
  frase: { pt: `frase ${slug}`, en: `phrase ${slug}` },
  descricao: 'd',
  destaques: [{ pt: 'um destaque', en: 'a highlight' }],
  tipo: 'subdominio',
  url: `https://${slug}-fabio-araujo.vercel.app`,
  host: `${slug}-fabio-araujo.vercel.app`,
  status: 'no-ar',
  ano: 2026,
  stack: ['TS'],
  cor: '#123456',
  capa: `/capas/${slug}.webp`,
  repo: null,
  destaque: false,
  apelidos: [],
  ...extra,
})

const dados: DadosDaVitrine = {
  hub: { nome: 'Fabio Araujo', url: 'https://h', github: 'https://g', linkedin: 'https://l', email: 'e@x' },
  projetos: [projeto('saideira', { destaque: true, repo: 'https://github.com/x/saideira' }), projeto('passinho')],
}

describe('pagina', () => {
  const pt = pagina(dados, 'pt').valor
  const en = pagina(dados, 'en').valor

  it('um cartão por projeto, com link pra /<slug>', () => {
    expect(pt.match(/<article class="cartao/g)).toHaveLength(2)
    expect(pt).toContain('href="/saideira"')
    expect(pt).toContain('href="/passinho"')
    expect(pt).toContain('cartao--grande')
  })

  it('nenhum style="" inline (a CSP bloquearia)', () => {
    expect(pt).not.toMatch(/\sstyle=/)
    expect(folha(dados.projetos[0]!, 'pt').valor).not.toMatch(/\sstyle=/)
  })

  it('troca de língua troca os textos', () => {
    expect(pt).toContain('frase saideira')
    expect(en).toContain('phrase saideira')
    expect(en).toContain('Live')
  })

  it('não usa as palavras proibidas na tela', () => {
    for (const html of [pt, en]) {
      expect(html.toLowerCase()).not.toMatch(/portf[oó]lio|deploy/)
    }
  })

  it('a folha não fica dentro da página (ela mora no index.html)', () => {
    expect(pt).not.toContain('<dialog')
  })
})

describe('folha', () => {
  it('repo público vira botão de código; fechado vira aviso', () => {
    expect(folha(dados.projetos[0]!, 'pt').valor).toContain('href="https://github.com/x/saideira"')
    expect(folha(dados.projetos[1]!, 'pt').valor).toContain('Código fechado')
  })

  it('abrir leva pro endereço do projeto em aba nova', () => {
    const f = folha(dados.projetos[1]!, 'en').valor
    expect(f).toContain('href="https://passinho-fabio-araujo.vercel.app" target="_blank" rel="noopener"')
    expect(f).toContain('Open')
  })

  it('projeto sem capa ganha a inicial no lugar', () => {
    expect(folha(projeto('zeta', { capa: null }), 'pt').valor).toContain('folha__capa--vazia')
  })
})

describe('descricaoPagina', () => {
  it('nome que termina em ponto (passinho.) não vira ponto dobrado', async () => {
    const { TEXTOS } = await import('../src/i18n.ts')
    expect(TEXTOS.pt.descricaoPagina('Saideira, passinho.')).toMatch(/passinho\.$/)
    expect(TEXTOS.en.descricaoPagina('Saideira, passinho.')).not.toContain('..')
    // e não come letra de nome que não termina em ponto
    expect(TEXTOS.pt.descricaoPagina('Saideira, HSK')).toMatch(/HSK\.$/)
  })
})
