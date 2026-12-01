/**
 * A página inteira como HTML em texto. As mesmas funções rodam no Node (o
 * pré-render grava o HTML pronto em dist/) e no navegador (troca de língua).
 * Nada aqui mexe no DOM.
 */
import { texto } from '../nucleo/textos.ts'
import type { Idioma } from '../nucleo/tipos.ts'
import type { DadosDaVitrine, ProjetoNaVitrine } from '../nucleo/vitrine.ts'
import { html, type Html } from './html.ts'
import { TEXTOS } from './i18n.ts'
import { icone } from './icones.ts'

/** Largura × altura das capas (capturas de celular, ver scripts/capturas.ts). */
export const CAPA_L = 780
export const CAPA_A = 1400

function selo(p: ProjetoNaVitrine, idioma: Idioma): Html {
  return html`<span class="selo selo--${p.status}">${TEXTOS[idioma].status[p.status]}</span>`
}

function ponto(p: ProjetoNaVitrine, idioma: Idioma): Html {
  const t = TEXTOS[idioma]
  return html`<span class="ponto" data-ponto="${p.slug}" data-estado="conferindo" role="img" aria-label="${t.conferindo}"></span>`
}

function capa(p: ProjetoNaVitrine, idioma: Idioma, classe: string, carregar: 'lazy' | 'eager' = 'lazy'): Html {
  if (!p.capa) {
    return html`<div class="${classe} ${classe}--vazia" aria-hidden="true"><span>${p.nome.slice(0, 1)}</span></div>`
  }
  return html`<div class="${classe}">
    <img src="${p.capa}" alt="${TEXTOS[idioma].telaDe(p.nome)}" width="${CAPA_L}" height="${CAPA_A}" loading="${carregar}" decoding="async" />
  </div>`
}

export function cartao(p: ProjetoNaVitrine, idioma: Idioma, i: number): Html {
  const t = TEXTOS[idioma]
  // a cor vem de src/gerado/cores.css ([data-cor="slug"]): a CSP não deixa style="" inline
  return html`<article class="cartao${p.destaque ? ' cartao--grande' : ''}" data-slug="${p.slug}" data-cor="${p.slug}" data-i="${i}">
    <a class="cartao__link" href="/${p.slug}" aria-label="${t.detalhesDe(p.nome)}"></a>
    <span class="cartao__seta" aria-hidden="true">${icone.saida(16)}</span>
    <div class="cartao__texto">
      <div class="cartao__topo">${selo(p, idioma)}<span class="cartao__ano">${p.ano}</span></div>
      <h3 class="cartao__nome">${p.nome}</h3>
      <p class="cartao__frase">${texto(p.frase, idioma)}</p>
      <span class="endereco">${ponto(p, idioma)}<span class="endereco__host">${p.host}</span><span class="endereco__estado" data-aviso="${p.slug}"></span></span>
    </div>
    ${capa(p, idioma, 'cartao__capa')}
  </article>`
}

export function topo(d: DadosDaVitrine, idioma: Idioma): Html {
  const t = TEXTOS[idioma]
  const outra: Idioma = idioma === 'pt' ? 'en' : 'pt'
  return html`<header class="topo vidro-real">
    <a class="topo__marca" href="/" aria-label="${d.hub.nome}">
      <span class="monograma" aria-hidden="true">fa</span><span class="topo__nome">${d.hub.nome}</span>
    </a>
    <div class="topo__acoes">
      <span class="topo__status" data-contagem aria-live="polite">${t.conferindo}</span>
      <a class="topo__lingua" href="?lang=${outra}" data-trocar-lingua="${outra}" lang="${outra === 'en' ? 'en' : 'pt-BR'}" aria-label="${t.trocarLingua}">${t.outraLingua}</a>
      <a class="topo__icone" href="${d.hub.github}" target="_blank" rel="noopener" aria-label="GitHub">${icone.github(18)}</a>
    </div>
  </header>`
}

export function heroi(d: DadosDaVitrine, idioma: Idioma): Html {
  const t = TEXTOS[idioma]
  return html`<section class="heroi" aria-labelledby="heroi-nome">
    <p class="heroi__rotulo">${t.rotulo}</p>
    <h1 class="heroi__nome" id="heroi-nome">${d.hub.nome}</h1>
    <p class="heroi__frase">${t.frase}</p>
    <p class="heroi__subfrase">${t.subfrase}</p>
    <div class="heroi__acoes">
      <a class="botao botao--claro" href="#projetos">${t.verProjetos}${icone.baixo(16)}</a>
      <a class="botao botao--vidro" href="${d.hub.github}" target="_blank" rel="noopener">${icone.github(16)}GitHub</a>
      <a class="botao botao--vidro" href="${d.hub.linkedin}" target="_blank" rel="noopener">${icone.linkedin(16)}LinkedIn</a>
    </div>
  </section>`
}

export function grade(d: DadosDaVitrine, idioma: Idioma): Html {
  const t = TEXTOS[idioma]
  return html`<section class="projetos" id="projetos" aria-labelledby="projetos-titulo">
    <div class="projetos__cabeca">
      <h2 class="projetos__titulo" id="projetos-titulo">${t.tituloProjetos}</h2>
      <p class="projetos__legenda">${t.legendaProjetos}</p>
    </div>
    <div class="grade">${d.projetos.map((p, i) => cartao(p, idioma, i))}</div>
  </section>`
}

export function rodape(d: DadosDaVitrine, idioma: Idioma): Html {
  const t = TEXTOS[idioma]
  return html`<footer class="rodape">
    <div class="rodape__linha">
      <span class="rodape__nome">${d.hub.nome}</span><span class="rodape__local">${t.rodape}</span>
    </div>
    <nav class="rodape__links" aria-label="Contato">
      <a href="${d.hub.github}" target="_blank" rel="noopener">${icone.github(16)}GitHub</a>
      <a href="${d.hub.linkedin}" target="_blank" rel="noopener">${icone.linkedin(16)}LinkedIn</a>
      <a href="mailto:${d.hub.email}">${icone.email(16)}${d.hub.email}</a>
    </nav>
    <p class="rodape__nota">${t.feitoAssim}</p>
  </footer>`
}

/** O miolo da folha de detalhes de um projeto. */
export function folha(p: ProjetoNaVitrine, idioma: Idioma): Html {
  const t = TEXTOS[idioma]
  return html`<div class="folha__vidro" data-cor="${p.slug}">
    <button class="folha__fechar" type="button" data-fechar aria-label="${t.fechar}">${icone.fechar(18)}</button>
    ${capa(p, idioma, 'folha__capa', 'eager')}
    <div class="folha__conteudo">
      <div class="folha__texto">
      <div class="folha__topo">${selo(p, idioma)}<span class="cartao__ano">${p.ano}</span></div>
      <h2 class="folha__nome" id="folha-nome">${p.nome}</h2>
      <p class="folha__frase">${texto(p.frase, idioma)}</p>
      <p class="folha__descricao">${texto(p.descricao, idioma)}</p>
      ${p.destaques.length > 0 &&
      html`<h3 class="folha__subtitulo">${t.destaques}</h3>
        <ul class="folha__destaques">${p.destaques.map((x) => html`<li>${texto(x, idioma)}</li>`)}</ul>`}
      <h3 class="folha__subtitulo">${t.feitoCom}</h3>
      <ul class="chips">${p.stack.map((s) => html`<li class="chip">${s}</li>`)}</ul>
      <p class="folha__endereco">${ponto(p, idioma)}<span class="endereco__host">${p.host}</span><span class="folha__ms" data-ms="${p.slug}"></span></p>
      </div>
      <div class="folha__acoes">
        <a class="botao botao--cor" href="${p.url}" target="_blank" rel="noopener">${t.abrir}${icone.saida(16)}</a>
        ${p.repo
          ? html`<a class="botao botao--vidro" href="${p.repo}" target="_blank" rel="noopener">${icone.codigo(16)}${t.codigo}</a>`
          : html`<span class="botao botao--vidro botao--mudo">${icone.cadeado(16)}${t.codigoFechado}</span>`}
        <button class="botao botao--vidro" type="button" data-copiar="${p.slug}">${icone.link(16)}<span>${t.copiarLink}</span></button>
      </div>
    </div>
  </div>`
}

/**
 * Tudo que vai dentro de #app. A folha (<dialog data-folha>) fica FORA do
 * #app, no index.html: trocar de língua redesenha o #app sem derrubar a
 * folha aberta.
 */
export function pagina(d: DadosDaVitrine, idioma: Idioma): Html {
  return html`${topo(d, idioma)}<main id="conteudo">${heroi(d, idioma)}${grade(d, idioma)}</main>${rodape(d, idioma)}`
}
