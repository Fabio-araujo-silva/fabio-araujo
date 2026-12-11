/**
 * Abrir e fechar a folha de detalhes (o <dialog>), com:
 *  - endereço próprio (/slug) e o botão voltar fechando a folha;
 *  - transição de "a tela do cartão vira a tela da folha" (View Transitions)
 *    quando o navegador tem e o modo é pleno;
 *  - foco devolvido pro cartão de onde a pessoa veio.
 */
import { texto } from '../nucleo/textos.ts'
import type { Idioma } from '../nucleo/tipos.ts'
import type { ProjetoNaVitrine } from '../nucleo/vitrine.ts'
import { TEXTOS } from './i18n.ts'
import { folha as renderFolha } from './render.ts'
import { caminhoDo, comBusca } from './rotas.ts'
import { pintarStatus } from './status.ts'

interface Contexto {
  projetos: Map<string, ProjetoNaVitrine>
  idioma: () => Idioma
  tituloBase: string
}

let ctx: Contexto
let dialogo: HTMLDialogElement
let aberto: string | null = null
let origem: HTMLElement | null = null
/** a folha foi aberta por clique (empilhou histórico) ou veio direto pela URL? */
let empilhou = false

const podeTransicao = () =>
  'startViewTransition' in document &&
  !document.documentElement.classList.contains('leve') &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches

function trocar(f: () => void, capaDoCartao?: HTMLElement | null) {
  if (!podeTransicao() || !capaDoCartao) return f()
  capaDoCartao.style.viewTransitionName = 'capa'
  const vt = document.startViewTransition(() => {
    capaDoCartao.style.viewTransitionName = ''
    f()
    dialogo.querySelector<HTMLElement>('.folha__capa')?.style.setProperty('view-transition-name', 'capa')
  })
  vt.finished.finally(() => {
    dialogo.querySelector<HTMLElement>('.folha__capa')?.style.removeProperty('view-transition-name')
  })
}

export function iniciarFolha(c: Contexto): void {
  ctx = c
  dialogo = document.querySelector<HTMLDialogElement>('[data-folha]')!

  // clicar fora da folha (no fundo escuro) fecha; "copiar link" copia o atalho /ir/<slug>
  dialogo.addEventListener('click', (e) => {
    const alvo = e.target as HTMLElement
    if (e.target === dialogo || alvo.closest('[data-fechar]')) return fecharFolha()
    const copiar = alvo.closest<HTMLButtonElement>('[data-copiar]')
    if (copiar) void copiarAtalho(copiar)
  })
  // Esc: o dialog fecharia sozinho; a gente fecha do nosso jeito (histórico)
  dialogo.addEventListener('cancel', (e) => {
    e.preventDefault()
    fecharFolha()
  })
}

/** Link curto pra mandar: https://<vitrine>/ir/<slug> (vai direto pro projeto). */
export function atalho(origem: string, slug: string): string {
  return `${origem}/ir/${slug}`
}

async function copiarAtalho(botao: HTMLButtonElement) {
  const rotulo = botao.querySelector('span')
  const t = TEXTOS[ctx.idioma()]
  try {
    await navigator.clipboard.writeText(atalho(location.origin, botao.dataset.copiar!))
    if (rotulo) rotulo.textContent = t.copiado
    botao.dataset.copiado = ''
    setTimeout(() => {
      if (rotulo) rotulo.textContent = t.copiarLink
      delete botao.dataset.copiado
    }, 1800)
  } catch {
    // sem permissão de área de transferência: abre o atalho, que dá pra copiar da barra
    window.open(atalho(location.origin, botao.dataset.copiar!), '_blank', 'noopener')
  }
}

export function abrirFolha(slug: string, opcoes: { empilhar: boolean; de?: HTMLElement | null }): void {
  const p = ctx.projetos.get(slug)
  if (!p) return
  if (opcoes.empilhar) {
    history.pushState({ slug }, '', comBusca(caminhoDo(slug), location.search))
    empilhou = true
  }
  origem = opcoes.de ?? document.querySelector<HTMLElement>(`[data-slug="${slug}"] .cartao__link`)
  const capa = origem?.closest('.cartao')?.querySelector<HTMLElement>('.cartao__capa')
  trocar(() => {
    dialogo.innerHTML = renderFolha(p, ctx.idioma()).valor
    pintarStatus(dialogo, ctx.idioma())
    if (!dialogo.open) dialogo.showModal()
    dialogo.querySelector<HTMLElement>('.folha__texto')?.scrollTo(0, 0)
  }, opcoes.empilhar ? capa : null)
  aberto = slug
  document.title = `${texto(p.nome, ctx.idioma())} · ${ctx.tituloBase}`
}

/** Fecha a folha. Se ela empilhou histórico, volta (o popstate termina o serviço). */
export function fecharFolha(): void {
  if (!aberto) return
  if (empilhou) {
    empilhou = false
    history.back()
    return
  }
  history.replaceState(null, '', comBusca('/', location.search))
  fecharSemHistorico()
}

export function fecharSemHistorico(): void {
  if (!aberto) return
  const capa = origem?.closest('.cartao')?.querySelector<HTMLElement>('.cartao__capa')
  const fechar = () => {
    dialogo.close()
    aberto = null
    document.title = ctx.tituloBase
  }
  if (podeTransicao() && capa) {
    dialogo.querySelector<HTMLElement>('.folha__capa')?.style.setProperty('view-transition-name', 'capa')
    const vt = document.startViewTransition(() => {
      dialogo.querySelector<HTMLElement>('.folha__capa')?.style.removeProperty('view-transition-name')
      fechar()
      capa.style.viewTransitionName = 'capa'
    })
    vt.finished.finally(() => {
      capa.style.viewTransitionName = ''
    })
  } else fechar()
  origem?.focus({ preventScroll: true })
}

export function folhaAberta(): string | null {
  return aberto
}

/** Re-renderiza a folha aberta (troca de língua). */
export function redesenharFolha(): void {
  if (!aberto) return
  const p = ctx.projetos.get(aberto)!
  dialogo.innerHTML = renderFolha(p, ctx.idioma()).valor
  pintarStatus(dialogo, ctx.idioma())
  document.title = `${texto(p.nome, ctx.idioma())} · ${ctx.tituloBase}`
}
