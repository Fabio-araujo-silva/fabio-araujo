/**
 * Reflexo que segue o ponteiro nos cartões (o ::after lê --mx/--my).
 * Um rAF por quadro no máximo, só no cartão sob o mouse, e nada em tela de
 * toque (lá não existe hover).
 */
export function ligarBrilho(raiz: HTMLElement): void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
  let alvo: HTMLElement | null = null
  let x = 0
  let y = 0
  let agendado = false

  const pintar = () => {
    agendado = false
    if (!alvo) return
    const r = alvo.getBoundingClientRect()
    alvo.style.setProperty('--mx', `${x - r.left}px`)
    alvo.style.setProperty('--my', `${y - r.top}px`)
  }

  raiz.addEventListener(
    'pointermove',
    (e) => {
      const cartao = (e.target as HTMLElement).closest<HTMLElement>('.cartao')
      alvo = cartao
      if (!cartao) return
      x = e.clientX
      y = e.clientY
      if (!agendado) {
        agendado = true
        requestAnimationFrame(pintar)
      }
    },
    { passive: true },
  )
}
