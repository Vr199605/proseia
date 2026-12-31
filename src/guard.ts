/**
 * Um toque duplo não pode valer duas vezes: o segundo cai no botão que acabou de tomar o lugar do
 * primeiro ("Conferir" vira "Continuar") e pula a explicação, ou queima a questão seguinte.
 */
const WINDOW_MS = 400
const RADIUS_PX = 30

export function guardDoubleActions(): () => void {
  let last: { at: number; x: number; y: number; el: Element | null } = { at: -Infinity, x: 0, y: 0, el: null }
  const stop = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation() }
  const click = (e: MouseEvent) => {
    // Clique de teclado não tem posição, e quem cuida dele é o bloqueio de tecla repetida.
    if (!(e.target instanceof Element) || (!e.clientX && !e.clientY)) return
    const el = e.target.closest('button, a')
    if (!el) return
    const near = Math.hypot(e.clientX - last.x, e.clientY - last.y) < RADIUS_PX
    // No banco de palavras, a linha da resposta quebra e outra palavra vai parar sob o dedo: é um toque de verdade.
    const otherWord = el !== last.el && el.matches('[data-word]') && !!last.el?.matches('[data-word]')
    if (!otherWord && (e.detail > 1 || (near && e.timeStamp - last.at < WINDOW_MS))) return stop(e)
    last = { at: e.timeStamp, x: e.clientX, y: e.clientY, el }
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.repeat && !(e.target instanceof HTMLTextAreaElement && e.target.enterKeyHint === 'enter')) stop(e)
  }
  window.addEventListener('click', click, true)
  window.addEventListener('keydown', key, true)
  return () => { window.removeEventListener('click', click, true); window.removeEventListener('keydown', key, true) }
}
