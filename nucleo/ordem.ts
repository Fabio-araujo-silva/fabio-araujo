/**
 * A ordem da vitrine: `projetos/ordem.json`, uma lista de slugs de cima pra
 * baixo. O painel da vitrine grava esse arquivo (commit na main = publica).
 *
 * Projeto que não está na lista (acabou de nascer, ninguém reordenou ainda)
 * entra no fim, na ordem do campo `ordem` do manifesto. Slug da lista que não
 * existe mais é ignorado.
 */

export const ARQUIVO_DA_ORDEM = 'projetos/ordem.json'

const SOBRE =
  'Ordem da vitrine, de cima pra baixo. Quem grava é o painel da vitrine (cada vez que salva, vira um commit na main e publica). ' +
  'Projeto que não estiver aqui entra no fim, pelo campo "ordem" do manifesto.'

/** Lê o texto do ordem.json. Lança com uma mensagem clara se o formato estiver errado. */
export function lerListaDaOrdem(texto: string): string[] {
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch (e) {
    throw new Error(`${ARQUIVO_DA_ORDEM}: JSON inválido (${(e as Error).message})`)
  }
  const lista = (bruto as { ordem?: unknown } | null)?.ordem
  if (!Array.isArray(lista) || !lista.every((s) => typeof s === 'string')) {
    throw new Error(`${ARQUIVO_DA_ORDEM}: esperava { "ordem": ["slug", ...] }`)
  }
  return [...new Set(lista as string[])]
}

/** O texto do ordem.json, no mesmo formato dos manifestos (2 espaços, quebra no fim). */
export function textoDaOrdem(lista: readonly string[]): string {
  return `${JSON.stringify({ sobre: SOBRE, ordem: lista }, null, 2)}\n`
}

/**
 * Põe os itens na ordem da lista. Quem não está na lista vai pro fim, na ordem
 * em que já vinha (o sort é estável).
 */
export function aplicarOrdem<T extends { slug: string }>(itens: readonly T[], lista: readonly string[]): T[] {
  const posicao = new Map(lista.map((s, i) => [s, i]))
  const de = (t: T) => posicao.get(t.slug) ?? Number.POSITIVE_INFINITY
  return [...itens].sort((a, b) => de(a) - de(b))
}

export type Conferencia = { ok: true; lista: string[] } | { ok: false; erro: string }

/**
 * Confere a ordem que chegou do painel: tem que ser exatamente os projetos que
 * estão no ar, cada um uma vez.
 */
export function conferirNovaOrdem(pedida: unknown, slugs: readonly string[]): Conferencia {
  if (!Array.isArray(pedida) || !pedida.every((s) => typeof s === 'string')) {
    return { ok: false, erro: 'A ordem tem que ser uma lista de slugs.' }
  }
  const lista = pedida as string[]
  const conhecidos = new Set(slugs)
  const estranhos = lista.filter((s) => !conhecidos.has(s))
  if (estranhos.length) return { ok: false, erro: `Projeto desconhecido: ${estranhos.join(', ')}.` }
  if (new Set(lista).size !== lista.length) return { ok: false, erro: 'Tem projeto repetido na lista.' }
  const faltando = slugs.filter((s) => !lista.includes(s))
  if (faltando.length) return { ok: false, erro: `Faltou: ${faltando.join(', ')}.` }
  return { ok: true, lista: [...lista] }
}

/**
 * A lista que vai pro arquivo: a nova ordem e, no fim, slugs que já estavam no
 * arquivo mas ainda não estão no ar (um projeto que acabou de entrar na main e
 * cujo build ainda não terminou não perde o lugar).
 */
export function juntarComOArquivo(nova: readonly string[], doArquivo: readonly string[]): string[] {
  const ja = new Set(nova)
  return [...nova, ...doArquivo.filter((s) => !ja.has(s))]
}

/**
 * Quantos cartões saem grandes com N projetos (regra do cartao.css, só no
 * computador): toda linha fecha cheia. N%3 = 0 → nenhum; = 2 → 2; = 1 → 4.
 */
export function quantosGrandes(n: number): number {
  const resto = n % 3
  if (resto === 2) return 2
  if (resto === 1) return n >= 4 ? 4 : 1
  return 0
}
