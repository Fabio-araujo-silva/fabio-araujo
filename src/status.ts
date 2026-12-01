/**
 * Bolinhas ao vivo: pergunta /api/status e pinta cada endereço com o estado
 * dele (no ar, lento, fora). Roda quando o navegador estiver ocioso, pra não
 * disputar com a primeira pintura.
 */
import type { Estado, Saude } from '../nucleo/saude.ts'
import type { Idioma } from '../nucleo/tipos.ts'
import { TEXTOS } from './i18n.ts'

export interface RespostaDeStatus {
  atualizadoEm: string
  projetos: Saude[]
}

let ultimo: RespostaDeStatus | null = null

export async function buscarStatus(fetcher: typeof fetch = fetch): Promise<RespostaDeStatus | null> {
  try {
    const r = await fetcher('/api/status', { headers: { accept: 'application/json' } })
    if (!r.ok) return null
    ultimo = (await r.json()) as RespostaDeStatus
    return ultimo
  } catch {
    return null
  }
}

/** Quantos estão de pé (no ar ou lentos). */
export function contarNoAr(projetos: Saude[]): number {
  return projetos.filter((p) => p.estado === 'no-ar' || p.estado === 'lento').length
}

/** Pinta tudo que está na página (cartões, folha aberta, contagem do topo). */
export function pintarStatus(raiz: ParentNode, idioma: Idioma, resposta: RespostaDeStatus | null = ultimo): void {
  const t = TEXTOS[idioma]
  const contagem = raiz.querySelector<HTMLElement>('[data-contagem]')
  if (!resposta) {
    // sem resposta (offline, dev sem rede): some com o "conferindo" e não mente
    raiz.querySelectorAll<HTMLElement>('[data-ponto]').forEach((el) => {
      el.dataset.estado = 'sem-checagem'
      el.setAttribute('aria-label', t.estado['sem-checagem'])
    })
    if (contagem) contagem.textContent = ''
    return
  }
  const porSlug = new Map(resposta.projetos.map((s) => [s.slug, s]))
  raiz.querySelectorAll<HTMLElement>('[data-ponto]').forEach((el) => {
    const s = porSlug.get(el.dataset.ponto!)
    const estado: Estado = s?.estado ?? 'sem-checagem'
    el.dataset.estado = estado
    el.setAttribute('aria-label', t.estado[estado])
    el.title = t.estado[estado] + (s?.ms !== undefined ? ` · ${s.ms} ms` : '')
  })
  // em texto também, não só na cor: "lento" e "fora do ar" aparecem ao lado do endereço
  raiz.querySelectorAll<HTMLElement>('[data-aviso]').forEach((el) => {
    const s = porSlug.get(el.dataset.aviso!)
    el.textContent = s && (s.estado === 'lento' || s.estado === 'fora') ? t.estado[s.estado] : ''
    el.dataset.estado = s?.estado ?? ''
  })
  raiz.querySelectorAll<HTMLElement>('[data-ms]').forEach((el) => {
    const s = porSlug.get(el.dataset.ms!)
    el.textContent = s?.ms !== undefined && s.estado !== 'fora' ? `${t.estado[s.estado]} · ${s.ms} ms` : s ? t.estado[s.estado] : ''
  })
  if (contagem) {
    contagem.innerHTML = ''
    const ponto = document.createElement('span')
    ponto.className = 'ponto'
    ponto.dataset.estado = contarNoAr(resposta.projetos) > 0 ? 'no-ar' : 'fora'
    contagem.append(ponto, t.noAr(contarNoAr(resposta.projetos)))
  }
}

export function quandoOcioso(f: () => void): void {
  if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 1500 })
  else setTimeout(f, 300)
}
