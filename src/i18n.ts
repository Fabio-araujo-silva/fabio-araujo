/**
 * Textos da interface nas duas línguas. Os textos dos PROJETOS ficam nos
 * projeto.json; aqui só o que é da vitrine.
 *
 * Regra de escrita: nada de "portfólio" nem "deploy" na tela — a página
 * mostra coisas que estão no ar, e isso fala por si.
 */
import type { Idioma, Status } from '../nucleo/tipos.ts'
import type { Estado } from '../nucleo/saude.ts'

export interface Textos {
  lang: string
  pular: string
  rotulo: string
  frase: string
  subfrase: string
  verProjetos: string
  tituloProjetos: string
  legendaProjetos: string
  noAr: (n: number) => string
  conferindo: string
  status: Record<Status, string>
  estado: Record<Estado, string>
  abrir: string
  codigo: string
  codigoFechado: string
  copiarLink: string
  copiado: string
  fechar: string
  destaques: string
  feitoCom: string
  detalhesDe: (nome: string) => string
  telaDe: (nome: string) => string
  outraLingua: string
  trocarLingua: string
  rodape: string
  feitoAssim: string
  descricaoPagina: (nomes: string) => string
}

/** "Saideira, passinho." → "Saideira, passinho" (a frase põe o ponto dela). */
const semPontoFinal = (s: string) => s.replace(/\.+$/, '')

const pt: Textos = {
  lang: 'pt-BR',
  pular: 'Pular pros projetos',
  rotulo: 'Ciência de Dados · USP São Carlos',
  frase: 'Construo coisas que as pessoas usam e deixo no ar.',
  subfrase: 'Cada projeto nasceu pra resolver o problema de alguém perto de mim, e continua aberto pra todo mundo.',
  verProjetos: 'Ver projetos',
  tituloProjetos: 'No ar',
  legendaProjetos: 'Um endereço pra cada coisa. A bolinha diz se está de pé neste minuto.',
  noAr: (n) => (n === 1 ? '1 no ar agora' : `${n} no ar agora`),
  conferindo: 'conferindo…',
  status: { 'no-ar': 'No ar', beta: 'Beta', pausado: 'Pausado' },
  estado: { 'no-ar': 'no ar', lento: 'lento', fora: 'fora do ar', 'sem-checagem': 'sem checagem' },
  abrir: 'Abrir',
  codigo: 'Código',
  codigoFechado: 'Código fechado',
  copiarLink: 'Copiar link',
  copiado: 'Link copiado',
  fechar: 'Fechar',
  destaques: 'O que tem de bom',
  feitoCom: 'Feito com',
  detalhesDe: (nome) => `${nome}: ver detalhes`,
  telaDe: (nome) => `Tela do ${nome}`,
  outraLingua: 'EN',
  trocarLingua: 'Read in English',
  rodape: 'São Carlos, SP',
  feitoAssim: 'Esta página sai de um arquivo por projeto. Sem framework, 60 fps.',
  descricaoPagina: (nomes) => `Fabio Araujo, Ciência de Dados na USP. Projetos no ar: ${semPontoFinal(nomes)}.`,
}

const en: Textos = {
  lang: 'en',
  pular: 'Skip to projects',
  rotulo: 'Data Science · University of São Paulo',
  frase: 'I build things people use and keep them live.',
  subfrase: 'Every project was born to solve a problem for someone close to me, and stays open to everyone.',
  verProjetos: 'See projects',
  tituloProjetos: 'Live',
  legendaProjetos: 'One address per thing. The dot tells you if it is up this minute.',
  noAr: (n) => `${n} live right now`,
  conferindo: 'checking…',
  status: { 'no-ar': 'Live', beta: 'Beta', pausado: 'Paused' },
  estado: { 'no-ar': 'up', lento: 'slow', fora: 'down', 'sem-checagem': 'not checked' },
  abrir: 'Open',
  codigo: 'Code',
  codigoFechado: 'Closed source',
  copiarLink: 'Copy link',
  copiado: 'Link copied',
  fechar: 'Close',
  destaques: 'Highlights',
  feitoCom: 'Built with',
  detalhesDe: (nome) => `${nome}: see details`,
  telaDe: (nome) => `${nome} screen`,
  outraLingua: 'PT',
  trocarLingua: 'Ler em português',
  rodape: 'São Carlos, Brazil',
  feitoAssim: 'This page is generated from one file per project. No framework, 60 fps.',
  descricaoPagina: (nomes) => `Fabio Araujo, Data Science at USP. Live projects: ${semPontoFinal(nomes)}.`,
}

export const TEXTOS: Record<Idioma, Textos> = { pt, en }

const CHAVE = 'fa:idioma'

/** ?lang= na URL > escolha salva > língua do navegador > português. */
export function idiomaInicial(): Idioma {
  const daUrl = new URLSearchParams(location.search).get('lang')
  if (daUrl === 'en' || daUrl === 'pt') return daUrl
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (salvo === 'en' || salvo === 'pt') return salvo
  } catch {
    // modo privado sem storage: segue o navegador
  }
  return navigator.language?.toLowerCase().startsWith('pt') ? 'pt' : 'en'
}

export function salvarIdioma(i: Idioma): void {
  try {
    localStorage.setItem(CHAVE, i)
  } catch {
    // sem storage, vale só nesta aba
  }
}
