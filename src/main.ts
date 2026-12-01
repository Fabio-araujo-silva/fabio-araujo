/**
 * Ponto de entrada da vitrine.
 *
 * O HTML já chega pronto do pré-render (dist/index.html e dist/<slug>/index.html).
 * Aqui só: escolher o modo (pleno/leve), ligar os cliques, abrir a folha se a
 * URL for de um projeto, buscar o status ao vivo e trocar de língua.
 */
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './estilo/tokens.css'
import './estilo/base.css'
import './estilo/fundo.css'
import './estilo/vidro.css'
import './estilo/topo.css'
import './estilo/heroi.css'
import './estilo/cartao.css'
import './estilo/folha.css'
import './estilo/rodape.css'
import './estilo/movimento.css'
import './estilo/leve.css'
import './gerado/cores.css'

import type { Idioma } from '../nucleo/tipos.ts'
import type { DadosDaVitrine } from '../nucleo/vitrine.ts'
import dados from './gerado/vitrine.json'
import { ligarBrilho } from './brilho.ts'
import { aplicarModo, modoInicial, vigiarQuadros } from './desempenho.ts'
import { abrirFolha, fecharSemHistorico, folhaAberta, iniciarFolha, redesenharFolha } from './folha.ts'
import { idiomaInicial, salvarIdioma, TEXTOS } from './i18n.ts'
import { pagina } from './render.ts'
import { slugDoCaminho } from './rotas.ts'
import { buscarStatus, pintarStatus, quandoOcioso } from './status.ts'

const vitrine = dados as DadosDaVitrine
const projetos = new Map(vitrine.projetos.map((p) => [p.slug, p]))
const slugs = new Set(projetos.keys())
const app = document.getElementById('app')!
let idioma: Idioma = idiomaInicial()

// 1. modo: decide antes de qualquer animação começar
const modo = modoInicial()
aplicarModo(modo)
if (modo === 'pleno') vigiarQuadros(() => aplicarModo('leve'))

// 2. HTML: o pré-render vem em português; outra língua (ou sem pré-render) desenha aqui
function desenhar() {
  app.innerHTML = pagina(vitrine, idioma).valor
  app.dataset.idioma = idioma
  // o "pular" mora fora do #app (index.html): acompanha a língua aqui
  const pular = document.querySelector<HTMLAnchorElement>('.pular')
  if (pular) pular.textContent = TEXTOS[idioma].pular
}
if (app.dataset.idioma !== idioma || !app.firstElementChild) desenhar()
document.documentElement.lang = TEXTOS[idioma].lang

iniciarFolha({ projetos, idioma: () => idioma, tituloBase: vitrine.hub.nome })

// 3. a entrada é toda em CSS (movimento.css); aqui só o reflexo que segue o mouse
ligarBrilho(app)

// 4. cliques: cartão abre a folha; troca de língua sem recarregar
app.addEventListener('click', (e) => {
  const alvo = e.target as HTMLElement
  const link = alvo.closest<HTMLAnchorElement>('.cartao__link')
  if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
    e.preventDefault()
    abrirFolha(link.closest<HTMLElement>('.cartao')!.dataset.slug!, { empilhar: true, de: link })
    return
  }
  const trocar = alvo.closest<HTMLAnchorElement>('[data-trocar-lingua]')
  if (trocar) {
    e.preventDefault()
    idioma = trocar.dataset.trocarLingua as Idioma
    salvarIdioma(idioma)
    document.documentElement.lang = TEXTOS[idioma].lang
    desenhar()
    redesenharFolha()
    pintarStatus(document, idioma)
  }
})

// 5. voltar/avançar do navegador abre e fecha a folha
addEventListener('popstate', () => {
  const slug = slugDoCaminho(location.pathname, slugs)
  if (slug) abrirFolha(slug, { empilhar: false })
  else if (folhaAberta()) fecharSemHistorico()
})

// 6. link direto pra um projeto (/saideira): abre a folha na hora
const inicial = slugDoCaminho(location.pathname, slugs)
if (inicial) abrirFolha(inicial, { empilhar: false })

// 7. status ao vivo, sem atrapalhar a primeira pintura; de novo a cada 2 min
const atualizar = async () => pintarStatus(document, idioma, await buscarStatus())
quandoOcioso(atualizar)
setInterval(() => {
  if (!document.hidden) void atualizar()
}, 120_000)
