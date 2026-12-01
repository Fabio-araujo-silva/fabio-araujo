import type { Idioma, Texto } from './tipos.ts'

/** Texto na língua pedida; se só houver português, devolve o português. */
export function texto(t: Texto, idioma: Idioma): string {
  return typeof t === 'string' ? t : t[idioma]
}

/** `true` se o texto tem as duas línguas (ou se é só português). */
export function textoValido(t: unknown): t is Texto {
  if (typeof t === 'string') return t.trim().length > 0
  if (!t || typeof t !== 'object') return false
  const o = t as Record<string, unknown>
  return (
    typeof o.pt === 'string' &&
    typeof o.en === 'string' &&
    o.pt.trim().length > 0 &&
    o.en.trim().length > 0 &&
    Object.keys(o).length === 2
  )
}
