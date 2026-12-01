/** Montar HTML como texto, com escape. Serve no navegador e no Node (pré-render). */

const MAPA: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export function esc(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => MAPA[c]!)
}

/**
 * Template marcado: tudo que entra por ${} é escapado, menos o que já é
 * `Html` (vindo de outro html`` ou de `cru()`). Listas são juntadas.
 */
export class Html {
  readonly valor: string
  constructor(valor: string) {
    this.valor = valor
  }
  toString() {
    return this.valor
  }
}

export function cru(s: string): Html {
  return new Html(s)
}

function parte(v: unknown): string {
  if (v instanceof Html) return v.valor
  if (Array.isArray(v)) return v.map(parte).join('')
  if (v === false || v === null || v === undefined) return ''
  return esc(v)
}

export function html(textos: TemplateStringsArray, ...valores: unknown[]): Html {
  let s = textos[0]!
  valores.forEach((v, i) => {
    s += parte(v) + textos[i + 1]!
  })
  return new Html(s)
}
