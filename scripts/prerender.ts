/**
 * Pré-render (roda depois do `vite build`): grava o HTML pronto da página e
 * de cada projeto, com título, descrição e cartão de compartilhamento certos.
 *
 *   dist/index.html            → a vitrine
 *   dist/<slug>/index.html     → a vitrine com a folha daquele projeto (o JS abre)
 *   dist/404.html              → a vitrine, pra endereço que não existe
 *   dist/sitemap.xml, robots.txt, llms.txt (resumo pra LLMs)
 *
 * Usa as MESMAS funções de render do navegador (src/render.ts).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { texto } from '../nucleo/textos.ts'
import type { DadosDaVitrine, ProjetoNaVitrine } from '../nucleo/vitrine.ts'
import { esc } from '../src/html.ts'
import { TEXTOS } from '../src/i18n.ts'
import { pagina } from '../src/render.ts'
import { RAIZ } from './lib/registro.ts'

const DIST = join(RAIZ, 'dist')

export interface Cabeca {
  titulo: string
  descricao: string
  url: string
  imagem: string
  jsonLd: unknown
}

export function montarCabeca(c: Cabeca): string {
  const linhas = [
    `<title>${esc(c.titulo)}</title>`,
    `<meta name="description" content="${esc(c.descricao)}" />`,
    `<link rel="canonical" href="${esc(c.url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:locale:alternate" content="en_US" />`,
    `<meta property="og:title" content="${esc(c.titulo)}" />`,
    `<meta property="og:description" content="${esc(c.descricao)}" />`,
    `<meta property="og:url" content="${esc(c.url)}" />`,
    `<meta property="og:image" content="${esc(c.imagem)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(c.titulo)}" />`,
    `<meta name="twitter:description" content="${esc(c.descricao)}" />`,
    `<meta name="twitter:image" content="${esc(c.imagem)}" />`,
    // dado estruturado: não é script que roda, a CSP não se aplica
    `<script type="application/ld+json">${JSON.stringify(c.jsonLd).replace(/</g, '\\u003c')}</script>`,
  ]
  return linhas.join('\n    ')
}

export function preencher(modelo: string, cabeca: string, corpo: string): string {
  const ini = '<!--cabeca:inicio-->'
  const fim = '<!--cabeca:fim-->'
  const a = modelo.indexOf(ini)
  const b = modelo.indexOf(fim)
  if (a < 0 || b < 0 || !modelo.includes('<!--app-->')) {
    throw new Error('index.html sem os marcadores <!--cabeca:inicio-->, <!--cabeca:fim--> e <!--app-->')
  }
  return (modelo.slice(0, a) + cabeca + modelo.slice(b + fim.length))
    .replace('<div id="app"><!--app--></div>', `<div id="app" data-idioma="pt">${corpo}</div>`)
}

function pessoa(d: DadosDaVitrine) {
  return {
    '@type': 'Person',
    name: d.hub.nome,
    url: d.hub.url,
    sameAs: [d.hub.github, d.hub.linkedin],
    affiliation: { '@type': 'CollegeOrUniversity', name: 'Universidade de São Paulo' },
  }
}

function app(p: ProjetoNaVitrine, d: DadosDaVitrine) {
  return {
    '@type': 'WebApplication',
    name: texto(p.nome, 'pt'),
    description: texto(p.descricao, 'pt'),
    url: p.url,
    applicationCategory: 'WebApplication',
    operatingSystem: 'Web',
    inLanguage: 'pt-BR',
    author: { '@type': 'Person', name: d.hub.nome, url: d.hub.url },
    ...(p.repo ? { codeRepository: p.repo } : {}),
  }
}

export function sitemap(d: DadosDaVitrine): string {
  const urls = [d.hub.url, ...d.projetos.map((p) => `${d.hub.url}/${p.slug}`)]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}
</urlset>
`
}

/** /llms.txt: o site resumido em Markdown pra LLMs (convenção llmstxt.org). */
export function llmsTxt(d: DadosDaVitrine): string {
  const linhas = [
    `# ${d.hub.nome}`,
    '',
    `> ${TEXTOS.pt.descricaoPagina(d.projetos.map((p) => texto(p.nome, 'pt')).join(', '))}`,
    '',
    'Cada projeto abaixo está no ar no próprio endereço.',
    '',
    '## Projetos',
    '',
    ...d.projetos.map(
      (p) =>
        `- [${texto(p.nome, 'pt')}](${p.url}): ${texto(p.frase, 'pt')} Feito com ${p.stack.join(', ')}.${p.repo ? ` Código: ${p.repo}` : ''}`,
    ),
    '',
    '## Contato',
    '',
    `- GitHub: ${d.hub.github}`,
    `- LinkedIn: ${d.hub.linkedin}`,
    `- E-mail: ${d.hub.email}`,
    '',
  ]
  return linhas.join('\n')
}

function principal() {
  const dados = JSON.parse(readFileSync(join(RAIZ, 'src', 'gerado', 'vitrine.json'), 'utf8')) as DadosDaVitrine
  const modelo = readFileSync(join(DIST, 'index.html'), 'utf8')
  const corpo = pagina(dados, 'pt').valor
  const t = TEXTOS.pt
  const nomes = dados.projetos.map((p) => texto(p.nome, 'pt')).join(', ')
  const og = `${dados.hub.url}/og.png`

  const raiz = preencher(
    modelo,
    montarCabeca({
      titulo: `${dados.hub.nome} · ${t.frase}`,
      descricao: t.descricaoPagina(nomes),
      url: dados.hub.url,
      imagem: og,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [pessoa(dados), ...dados.projetos.map((p) => app(p, dados))],
      },
    }),
    corpo,
  )
  writeFileSync(join(DIST, 'index.html'), raiz)
  writeFileSync(join(DIST, '404.html'), raiz)

  for (const p of dados.projetos) {
    const html = preencher(
      modelo,
      montarCabeca({
        titulo: `${texto(p.nome, 'pt')} · ${dados.hub.nome}`,
        descricao: texto(p.frase, 'pt'),
        url: `${dados.hub.url}/${p.slug}`,
        imagem: p.capa ? `${dados.hub.url}${p.capa}` : og,
        jsonLd: { '@context': 'https://schema.org', ...app(p, dados) },
      }),
      corpo,
    )
    mkdirSync(join(DIST, p.slug), { recursive: true })
    writeFileSync(join(DIST, p.slug, 'index.html'), html)
  }

  writeFileSync(join(DIST, 'sitemap.xml'), sitemap(dados))
  writeFileSync(join(DIST, 'llms.txt'), llmsTxt(dados))
  writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${dados.hub.url}/sitemap.xml\n`)
  console.log(`✓ pré-render: / + ${dados.projetos.length} projeto(s) + 404 + sitemap`)
}

if (import.meta.main) principal()
