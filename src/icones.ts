/** Ícones em SVG inline (traço de 1.75, herdam a cor do texto). */
import { cru, type Html } from './html.ts'

const svg = (corpo: string, tamanho = 18): Html =>
  cru(
    `<svg class="icone" width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${corpo}</svg>`,
  )

export const icone = {
  saida: (t?: number) => svg('<path d="M7 17 17 7"/><path d="M8 7h9v9"/>', t),
  baixo: (t?: number) => svg('<path d="M12 5v14"/><path d="m6 13 6 6 6-6"/>', t),
  fechar: (t?: number) => svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', t),
  codigo: (t?: number) => svg('<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>', t),
  cadeado: (t?: number) => svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', t),
  link: (t?: number) =>
    svg('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>', t),
  email: (t?: number) => svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', t),
  github: (t?: number) =>
    svg(
      '<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
      t,
    ),
  linkedin: (t?: number) =>
    svg(
      '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
      t,
    ),
}
