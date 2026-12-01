/**
 * Checagem de saúde: pede o endereço de saúde de cada projeto e mede o tempo.
 * Usado pelo `npm run saude` e pela função /api/status da vitrine.
 */

export type Estado = 'no-ar' | 'lento' | 'fora' | 'sem-checagem'

export interface Saude {
  slug: string
  estado: Estado
  /** código HTTP, se respondeu */
  http?: number
  /** milissegundos até a resposta */
  ms?: number
}

export const LENTO_MS = 2500

export interface OpcoesDeChecagem {
  tempoLimiteMs?: number
  fetch?: typeof fetch
  agora?: () => number
}

export async function checar(
  slug: string,
  url: string | undefined,
  { tempoLimiteMs = 8000, fetch: f = fetch, agora = () => performance.now() }: OpcoesDeChecagem = {},
): Promise<Saude> {
  if (!url) return { slug, estado: 'sem-checagem' }
  const inicio = agora()
  try {
    const r = await f(url, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'user-agent': 'vitrine-fabio-araujo/1 (checagem de saude)' },
      signal: AbortSignal.timeout(tempoLimiteMs),
    })
    // o corpo não interessa; libera a conexão
    await r.body?.cancel().catch(() => {})
    const ms = Math.round(agora() - inicio)
    if (!r.ok) return { slug, estado: 'fora', http: r.status, ms }
    return { slug, estado: ms > LENTO_MS ? 'lento' : 'no-ar', http: r.status, ms }
  } catch {
    return { slug, estado: 'fora', ms: Math.round(agora() - inicio) }
  }
}

export async function checarTodos(
  alvos: Array<{ slug: string; url?: string }>,
  opcoes?: OpcoesDeChecagem,
): Promise<Saude[]> {
  return Promise.all(alvos.map((a) => checar(a.slug, a.url, opcoes)))
}
