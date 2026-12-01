/**
 * Governador de desempenho: decide entre o modo pleno (vidro de verdade,
 * luzes andando) e o modo leve (mesma cara, sem desfoque nem animação de
 * fundo). Objetivo: 60 fps em qualquer máquina, inclusive Chrome sem
 * aceleração de hardware, onde backdrop-filter derruba os quadros.
 *
 * Ordem da decisão:
 *   1. ?modo=leve | ?modo=pleno na URL (pra testar);
 *   2. prefers-reduced-transparency;
 *   3. WebGL desenhado por software (SwiftShader, Basic Render, llvmpipe);
 *   4. em tempo real: mediana dos quadros acima de ~22 ms numa janela curta.
 */

export type Modo = 'pleno' | 'leve'

const SOFTWARE = /swiftshader|basic render|llvmpipe|softpipe|software|microsoft basic/i

/** Nome do renderizador do WebGL, ou '' se não der pra saber. */
export function renderizador(): string {
  try {
    const canvas = document.createElement('canvas')
    const gl = (canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null
    if (!gl) return 'sem-webgl'
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const nome = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return nome
  } catch {
    return ''
  }
}

export function ehSoftware(nome: string): boolean {
  return nome === 'sem-webgl' || SOFTWARE.test(nome)
}

export function modoInicial(): Modo {
  const pedido = new URLSearchParams(location.search).get('modo')
  if (pedido === 'leve' || pedido === 'pleno') return pedido
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return 'leve'
  return ehSoftware(renderizador()) ? 'leve' : 'pleno'
}

/** Mediana de uma lista de números (quadros, em ms). */
export function mediana(xs: number[]): number {
  if (xs.length === 0) return 0
  const o = [...xs].sort((a, b) => a - b)
  const m = Math.floor(o.length / 2)
  return o.length % 2 ? o[m]! : (o[m - 1]! + o[m]!) / 2
}

/**
 * Mede ~1,5 s de quadros e chama `aoPesar` se a mediana passar do limite.
 * Ignora quando a aba está escondida (o navegador segura o rAF).
 */
export function vigiarQuadros(aoPesar: () => void, { janelaMs = 1500, limiteMs = 22 } = {}): () => void {
  const quadros: number[] = []
  let anterior = 0
  let inicio = 0
  let id = 0
  const passo = (t: number) => {
    if (document.hidden) {
      anterior = 0
      id = requestAnimationFrame(passo)
      return
    }
    if (anterior) quadros.push(t - anterior)
    else inicio = t
    anterior = t
    if (t - inicio < janelaMs) {
      id = requestAnimationFrame(passo)
      return
    }
    if (mediana(quadros) > limiteMs) aoPesar()
  }
  id = requestAnimationFrame(passo)
  return () => cancelAnimationFrame(id)
}

export function aplicarModo(modo: Modo): void {
  document.documentElement.classList.toggle('leve', modo === 'leve')
  document.documentElement.dataset.modo = modo
}
