/**
 * Painel da vitrine (admin.html): o dono entra com o Google e muda a ordem
 * dos projetos. Arrasta (mouse ou dedo na alça), usa as setas ou o teclado
 * (alça focada: ↑ ↓, Home, End). Salvar = POST /api/admin/ordem, que vira um
 * commit na main; o push publica e o painel acompanha até estar no ar.
 *
 * Sem innerHTML com dado: nome e endereço entram por textContent.
 */
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './estilo/tokens.css'
import './estilo/base.css'
import './estilo/fundo.css'
import './estilo/vidro.css'
import './estilo/topo.css'
import './estilo/leve.css'
import './estilo/admin.css'

import { quantosGrandes } from '../nucleo/ordem.ts'
import type { EstadoDoPainel, ProjetoDoPainel } from '../nucleo/servico-admin.ts'
import { aplicarModo, modoInicial } from './desempenho.ts'

const API = '/api/admin/ordem'
const AQUI = `${location.origin}${location.pathname}`
const ESPERA_DA_PUBLICACAO_MS = 5000
const LIMITE_DA_PUBLICACAO_MS = 6 * 60_000

aplicarModo(modoInicial())

// a vitrine volta pra cá só com o cookie; se um dia vier token no fragmento, ele some da barra e do histórico
if (location.hash.includes('fa_login')) history.replaceState(null, '', AQUI + location.search)

const raiz = document.getElementById('painel')!
const conta = document.querySelector<HTMLElement>('[data-conta]')!
const anuncio = document.querySelector<HTMLElement>('[data-anuncio]')!
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)')

// no npm run dev, ?como=ninguem|outro simula quem entrou (vite.config.ts)
const apiComTeste = import.meta.env.DEV && location.search ? `${API}${location.search}` : API

// ---------- pedaços de tela ----------

const SVG = {
  alca: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
  cima: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 15 6-6 6 6"/></svg>',
  baixo: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>',
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (classe) e.className = classe
  if (texto !== undefined) e.textContent = texto
  return e
}

function anunciar(texto: string) {
  anuncio.textContent = ''
  requestAnimationFrame(() => (anuncio.textContent = texto))
}

function linkDeEntrar(trocar = false): string {
  return `/api/entrar?volta=${encodeURIComponent(AQUI)}${trocar ? '&trocar=1' : ''}`
}

function telaSimples(titulo: string, texto: string, acao?: { rotulo: string; href: string }) {
  raiz.replaceChildren()
  const caixa = el('section', 'painel__caixa')
  caixa.append(el('h1', 'painel__titulo', titulo), el('p', 'painel__texto', texto))
  if (acao) {
    const a = el('a', 'botao botao--claro', acao.rotulo)
    a.href = acao.href
    caixa.append(a)
  }
  raiz.append(caixa)
  raiz.removeAttribute('aria-busy')
}

function mostrarConta(email: string | null) {
  conta.replaceChildren()
  if (!email) return
  const quem = el('span', 'painel__conta', email)
  quem.title = email
  const sair = el('a', 'botao botao--vidro painel__sair', 'Sair')
  sair.href = `/api/sair?volta=${encodeURIComponent(AQUI)}`
  conta.append(quem, sair)
}

// ---------- estado ----------

type Fase = 'parado' | 'salvando' | 'publicando' | 'no-ar' | 'erro'

let estado: EstadoDoPainel
let salva: string[] = []
let fase: Fase = 'parado'
let detalhe = ''
let lista: HTMLOListElement
let barraEstado: HTMLElement
let botaoSalvar: HTMLButtonElement
let botaoDesfazer: HTMLButtonElement
let esperaDaPublicacao = 0

const atual = (): string[] => [...lista.children].map((li) => (li as HTMLElement).dataset.slug!)
const iguais = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((s, i) => s === b[i])
const mudados = () => {
  const a = atual()
  return a.filter((s, i) => salva[i] !== s).length
}

// ---------- carregar ----------

async function carregar() {
  let r: Response
  try {
    r = await fetch(apiComTeste, { credentials: 'same-origin', cache: 'no-store' })
  } catch {
    return telaSimples('Sem conexão', 'Não deu pra falar com a vitrine. Confira a internet e recarregue.')
  }
  if (r.status === 401) {
    mostrarConta(null)
    return telaSimples('Painel da vitrine', 'Só o dono entra aqui. Entre com a conta Google dele.', { rotulo: 'Entrar com Google', href: linkDeEntrar() })
  }
  if (r.status === 403) {
    const j = (await r.json().catch(() => ({}))) as { email?: string }
    mostrarConta(j.email ?? null)
    return telaSimples('Essa conta não é a do dono', `Você entrou como ${j.email ?? 'outra conta'}. Entre com a conta do dono da vitrine.`, {
      rotulo: 'Entrar com outra conta',
      href: linkDeEntrar(true),
    })
  }
  if (!r.ok) {
    const j = (await r.json().catch(() => ({}))) as { mensagem?: string }
    return telaSimples('O painel não abriu', j.mensagem ?? `A vitrine respondeu ${r.status}. Tente de novo em instantes.`)
  }
  estado = (await r.json()) as EstadoDoPainel
  salva = [...estado.salva]
  mostrarConta(estado.eu.email)
  desenhar()
  if (!iguais(estado.noAr, salva)) {
    fase = 'publicando'
    detalhe = 'A ordem salva ainda está sendo publicada.'
    acompanharPublicacao()
  }
  atualizar()
}

// ---------- desenhar ----------

function linha(p: ProjetoDoPainel): HTMLLIElement {
  const li = el('li', 'linha')
  li.dataset.slug = p.slug

  const alca = el('button', 'linha__alca')
  alca.type = 'button'
  alca.innerHTML = SVG.alca
  alca.dataset.acao = 'alca'

  const pos = el('span', 'linha__pos')

  let capa: HTMLElement
  if (p.capa) {
    const img = el('img', 'linha__capa')
    img.src = p.capa
    img.alt = ''
    img.width = 36
    img.height = 64
    img.loading = 'lazy'
    img.decoding = 'async'
    img.draggable = false
    capa = img
  } else {
    capa = el('span', 'linha__capa linha__capa--vazia', p.nome.slice(0, 1).toUpperCase())
    capa.setAttribute('aria-hidden', 'true')
  }

  const texto = el('span', 'linha__texto')
  texto.append(el('span', 'linha__nome', p.nome), el('span', 'linha__host', p.tipo === 'link' ? `${p.host} · link` : p.host))

  const selo = el('span', 'linha__selo', 'grande')

  const setas = el('span', 'linha__setas')
  for (const [acao, rotulo] of [
    ['cima', 'Subir'],
    ['baixo', 'Descer'],
  ] as const) {
    const b = el('button', 'linha__seta')
    b.type = 'button'
    b.dataset.acao = acao
    b.innerHTML = SVG[acao]
    b.setAttribute('aria-label', `${rotulo} ${p.nome}`)
    setas.append(b)
  }

  li.append(alca, pos, capa, texto, selo, setas)
  return li
}

function desenhar() {
  raiz.replaceChildren()

  const cabeca = el('header', 'painel__cabeca')
  const sub = el(
    'p',
    'painel__texto',
    'Arraste pela alça (ou use as setas) pra mudar a ordem da vitrine. Salvar grava na main do GitHub e a vitrine publica sozinha, em cerca de 1 minuto.',
  )
  cabeca.append(el('h1', 'painel__titulo', 'Ordem da vitrine'), sub)
  raiz.append(cabeca)

  if (estado.aviso) raiz.append(el('p', 'painel__aviso', estado.aviso))

  lista = el('ol', 'ordem')
  lista.setAttribute('aria-label', 'Projetos, de cima pra baixo')
  for (const p of estado.projetos) lista.append(linha(p))
  raiz.append(lista)

  const grandes = quantosGrandes(estado.projetos.length)
  const nota = el(
    'p',
    'painel__nota',
    grandes
      ? `Com ${estado.projetos.length} projetos, os ${grandes} primeiros aparecem em cartão grande no computador (assim toda linha fecha cheia).`
      : `Com ${estado.projetos.length} projetos, todos os cartões têm o mesmo tamanho no computador.`,
  )
  raiz.append(nota)

  const barra = el('div', 'barra vidro-real')
  barraEstado = el('p', 'barra__estado')
  barraEstado.setAttribute('aria-live', 'polite')
  botaoDesfazer = el('button', 'botao botao--vidro', 'Desfazer')
  botaoDesfazer.type = 'button'
  botaoSalvar = el('button', 'botao botao--claro', 'Salvar ordem')
  botaoSalvar.type = 'button'
  const botoes = el('div', 'barra__botoes')
  botoes.append(botaoDesfazer, botaoSalvar)
  barra.append(barraEstado, botoes)
  raiz.append(barra)
  raiz.removeAttribute('aria-busy')

  botaoSalvar.addEventListener('click', salvar)
  botaoDesfazer.addEventListener('click', desfazer)
  lista.addEventListener('click', aoClicar)
  lista.addEventListener('keydown', aoTeclar)
  lista.addEventListener('pointerdown', aoApertar)
}

/** Números, selos de "grande", setas nas pontas e a barra de baixo. */
function atualizar() {
  const itens = [...lista.children] as HTMLLIElement[]
  const grandes = quantosGrandes(itens.length)
  itens.forEach((li, i) => {
    const nome = li.querySelector('.linha__nome')!.textContent
    li.querySelector('.linha__pos')!.textContent = String(i + 1)
    li.classList.toggle('linha--grande', i < grandes)
    li.classList.toggle('linha--mudou', salva[i] !== li.dataset.slug)
    li.querySelector<HTMLButtonElement>('[data-acao="cima"]')!.disabled = i === 0
    li.querySelector<HTMLButtonElement>('[data-acao="baixo"]')!.disabled = i === itens.length - 1
    li.querySelector('.linha__alca')!.setAttribute('aria-label', `Mover ${nome}, posição ${i + 1} de ${itens.length}. Setas pra cima e pra baixo movem.`)
  })

  const n = mudados()
  const ocupado = fase === 'salvando'
  botaoSalvar.disabled = ocupado || n === 0 || !estado.podeSalvar
  botaoDesfazer.disabled = ocupado || n === 0
  barraEstado.dataset.fase = n && !ocupado ? 'mudou' : fase

  if (ocupado) barraEstado.textContent = 'Salvando…'
  else if (n) barraEstado.textContent = n === 1 ? '1 projeto mudou de lugar' : `${n} projetos mudaram de lugar`
  else if (fase === 'publicando') barraEstado.textContent = detalhe || 'Salvo. Publicando…'
  else if (fase === 'no-ar') barraEstado.textContent = 'Salvo e no ar.'
  else if (fase === 'erro') barraEstado.textContent = detalhe
  else barraEstado.textContent = estado.podeSalvar ? 'Tudo salvo.' : 'Só leitura: falta o token do GitHub.'
}

// ---------- mover (setas e teclado) ----------

/** Anima de onde o item estava pra onde foi (FLIP): só transform. */
function animarDe(itens: HTMLElement[], antes: Map<HTMLElement, number>) {
  if (semMovimento.matches) return
  for (const it of itens) {
    const delta = (antes.get(it) ?? it.offsetTop) - it.offsetTop
    if (!delta) continue
    it.style.transition = 'none'
    it.style.transform = `translateY(${delta}px)`
    void it.offsetHeight
    it.style.transition = ''
    it.style.transform = ''
  }
}

function mover(li: HTMLLIElement, para: number, foco?: 'alca' | 'cima' | 'baixo') {
  const itens = [...lista.children] as HTMLLIElement[]
  const de = itens.indexOf(li)
  const alvo = Math.max(0, Math.min(itens.length - 1, para))
  if (alvo === de) return
  const antes = new Map(itens.map((it) => [it as HTMLElement, it.offsetTop]))
  const resto = itens.filter((it) => it !== li)
  resto.splice(alvo, 0, li)
  lista.append(...resto)
  animarDe(resto, antes)
  if (fase === 'no-ar' || fase === 'erro') fase = 'parado'
  atualizar()
  const nome = li.querySelector('.linha__nome')!.textContent
  anunciar(`${nome}: posição ${alvo + 1} de ${itens.length}.`)
  // a seta da ponta desliga: o foco vai pra alça
  const botao = foco && li.querySelector<HTMLButtonElement>(`[data-acao="${foco}"]`)
  ;(botao && !botao.disabled ? botao : li.querySelector<HTMLButtonElement>('.linha__alca')!).focus({ preventScroll: false })
}

function aoClicar(e: MouseEvent) {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-acao]')
  if (!b) return
  const li = b.closest<HTMLLIElement>('.linha')!
  const i = [...lista.children].indexOf(li)
  if (b.dataset.acao === 'cima') mover(li, i - 1, 'cima')
  if (b.dataset.acao === 'baixo') mover(li, i + 1, 'baixo')
}

function aoTeclar(e: KeyboardEvent) {
  const alca = (e.target as HTMLElement).closest('.linha__alca')
  if (!alca) return
  const li = alca.closest<HTMLLIElement>('.linha')!
  const i = [...lista.children].indexOf(li)
  const para = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: lista.children.length - 1 }[e.key]
  if (para === undefined) return
  e.preventDefault()
  mover(li, para, 'alca')
}

// ---------- arrastar (mouse em qualquer parte da linha; dedo só na alça) ----------

interface Arrasto {
  li: HTMLLIElement
  id: number
  /** onde a linha estaria sem arrastar + onde o ponteiro pegou (coordenada da página) */
  inicio: number
  yTela: number
  quadro: number
  de: number
}

let arrasto: Arrasto | null = null

function aoApertar(e: PointerEvent) {
  if (arrasto || e.button !== 0 || fase === 'salvando') return
  const alvo = e.target as HTMLElement
  const naAlca = alvo.closest('.linha__alca')
  if (!naAlca && (e.pointerType !== 'mouse' || alvo.closest('button'))) return
  const li = alvo.closest<HTMLLIElement>('.linha')
  if (!li) return
  e.preventDefault()
  li.setPointerCapture(e.pointerId)
  arrasto = { li, id: e.pointerId, inicio: e.clientY + scrollY, yTela: e.clientY, quadro: 0, de: [...lista.children].indexOf(li) }
  li.classList.add('linha--arrastando')
  lista.classList.add('ordem--arrastando')
  li.addEventListener('pointermove', aoMover)
  li.addEventListener('pointerup', aoSoltar)
  li.addEventListener('pointercancel', aoSoltar)
  arrasto.quadro = requestAnimationFrame(rolarSozinho)
}

function aoMover(e: PointerEvent) {
  if (!arrasto || e.pointerId !== arrasto.id) return
  arrasto.yTela = e.clientY
  posicionar()
}

/** Perto da borda da tela, a página rola sozinha (a lista é maior que a tela). */
function rolarSozinho() {
  if (!arrasto) return
  const borda = 90
  const embaixo = innerHeight - 110 // a barra de salvar fica embaixo
  let v = 0
  if (arrasto.yTela < borda) v = -Math.ceil(((borda - arrasto.yTela) / borda) * 18)
  else if (arrasto.yTela > embaixo) v = Math.ceil(((arrasto.yTela - embaixo) / 110) * 18)
  if (v) {
    scrollBy({ top: v, behavior: 'instant' })
    posicionar()
  }
  arrasto.quadro = requestAnimationFrame(rolarSozinho)
}

/** Segue o ponteiro e troca de lugar com o vizinho quando passa do meio dele. */
function posicionar() {
  if (!arrasto) return
  const { li } = arrasto
  let dy = arrasto.yTela + scrollY - arrasto.inicio
  for (;;) {
    const centro = li.offsetTop + dy + li.offsetHeight / 2
    const prox = li.nextElementSibling as HTMLElement | null
    const ant = li.previousElementSibling as HTMLElement | null
    let vizinho: HTMLElement | null = null
    if (prox && centro > prox.offsetTop + prox.offsetHeight / 2) vizinho = prox
    else if (ant && centro < ant.offsetTop + ant.offsetHeight / 2) vizinho = ant
    if (!vizinho) break
    const antes = new Map([
      [vizinho, vizinho.offsetTop],
      [li as HTMLElement, li.offsetTop],
    ])
    // move o VIZINHO (não a linha arrastada): ela não sai do DOM e não perde o ponteiro
    if (vizinho === prox) lista.insertBefore(prox, li)
    else lista.insertBefore(ant!, li.nextSibling)
    const passo = li.offsetTop - antes.get(li)!
    arrasto.inicio += passo
    dy -= passo
    animarDe([vizinho], antes)
    atualizar()
  }
  li.style.transform = `translateY(${dy}px)`
}

function aoSoltar(e: PointerEvent) {
  if (!arrasto || e.pointerId !== arrasto.id) return
  const { li, quadro, de } = arrasto
  arrasto = null
  cancelAnimationFrame(quadro)
  li.removeEventListener('pointermove', aoMover)
  li.removeEventListener('pointerup', aoSoltar)
  li.removeEventListener('pointercancel', aoSoltar)
  if (li.hasPointerCapture(e.pointerId)) li.releasePointerCapture(e.pointerId)
  lista.classList.remove('ordem--arrastando')
  li.classList.remove('linha--arrastando')
  // assenta no lugar novo
  li.style.transform = ''
  const para = [...lista.children].indexOf(li)
  if (para !== de) {
    if (fase === 'no-ar' || fase === 'erro') fase = 'parado'
    anunciar(`${li.querySelector('.linha__nome')!.textContent}: posição ${para + 1} de ${lista.children.length}.`)
  }
  atualizar()
}

// ---------- salvar e acompanhar ----------

function desfazer() {
  const porSlug = new Map(([...lista.children] as HTMLLIElement[]).map((li) => [li.dataset.slug!, li]))
  const antes = new Map(([...lista.children] as HTMLElement[]).map((it) => [it, it.offsetTop]))
  const itens = salva.map((s) => porSlug.get(s)!).filter(Boolean)
  lista.append(...itens)
  animarDe(itens, antes)
  atualizar()
  anunciar('Ordem salva de volta.')
}

async function salvar() {
  const ordem = atual()
  fase = 'salvando'
  atualizar()
  try {
    const r = await fetch(API, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ordem }),
    })
    const j = (await r.json().catch(() => ({}))) as { salva?: string[]; commit?: string; mensagem?: string; erro?: string }
    if (r.status === 401) {
      fase = 'erro'
      detalhe = 'A sessão venceu. Entre de novo (a ordem que você montou se perde).'
      return
    }
    if (!r.ok || !j.salva) {
      fase = 'erro'
      detalhe = j.mensagem ?? `Não salvou (a vitrine respondeu ${r.status}).`
      return
    }
    salva = j.salva
    fase = 'publicando'
    detalhe = `Salvo${j.commit ? ` (commit ${j.commit.slice(0, 7)})` : ''}. Publicando, costuma levar 1 minuto…`
    anunciar('Ordem salva. Publicando.')
    acompanharPublicacao()
  } catch {
    fase = 'erro'
    detalhe = 'Sem conexão: não salvou. Tente de novo.'
  } finally {
    atualizar()
  }
}

/** Pergunta de tempos em tempos qual ordem está no ar, até bater com a salva. */
function acompanharPublicacao() {
  clearTimeout(esperaDaPublicacao)
  const desde = Date.now()
  const alvo = [...salva]
  const passo = async () => {
    if (!iguais(alvo, salva)) return // salvou outra ordem: a nova espera manda
    try {
      const r = await fetch(apiComTeste, { credentials: 'same-origin', cache: 'no-store' })
      if (r.ok) {
        const j = (await r.json()) as EstadoDoPainel
        if (iguais(j.noAr, alvo)) {
          fase = 'no-ar'
          anunciar('A nova ordem está no ar.')
          atualizar()
          return
        }
      }
    } catch {
      // sem rede por um instante: tenta no próximo passo
    }
    if (Date.now() - desde > LIMITE_DA_PUBLICACAO_MS) {
      fase = 'erro'
      detalhe = 'Salvo, mas a publicação está demorando. Veja na Vercel (projeto fabio-araujo).'
      atualizar()
      return
    }
    esperaDaPublicacao = window.setTimeout(passo, ESPERA_DA_PUBLICACAO_MS)
  }
  esperaDaPublicacao = window.setTimeout(passo, ESPERA_DA_PUBLICACAO_MS)
}

// sair com ordem por salvar: o navegador pergunta
addEventListener('beforeunload', (e) => {
  if (lista && mudados() > 0) e.preventDefault()
})

void carregar()
