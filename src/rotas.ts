/**
 * Rotas da vitrine: "/" é a página, "/<slug>" é a mesma página com a folha
 * daquele projeto aberta. As duas existem como HTML de verdade (pré-render),
 * então dá pra mandar o link direto de um projeto.
 */

/** Slug do caminho, se for de um projeto conhecido. */
export function slugDoCaminho(caminho: string, slugs: ReadonlySet<string>): string | null {
  const limpo = caminho.replace(/^\/+|\/+$/g, '').split('/')[0] ?? ''
  try {
    const s = decodeURIComponent(limpo)
    return slugs.has(s) ? s : null
  } catch {
    return null
  }
}

export function caminhoDo(slug: string | null): string {
  return slug ? `/${slug}` : '/'
}

/** Mantém ?lang= e ?modo= ao trocar de rota. */
export function comBusca(caminho: string, busca: string): string {
  const atual = new URLSearchParams(busca)
  const fica = new URLSearchParams()
  for (const k of ['lang', 'modo']) {
    const v = atual.get(k)
    if (v) fica.set(k, v)
  }
  const q = fica.toString()
  return q ? `${caminho}?${q}` : caminho
}
