import { unlockSound } from '../sfx'

const SAVE_EVERY_MS = 5000

interface Living {
  resize: (width: number, height: number) => void
  save: () => void
  /** Called for every frame with the seconds since the last one. */
  frame: (seconds: number) => void
}

/** Keeps the game running: frames, size, and saving before the phone closes the page. */
export function live(stage: HTMLElement, { resize, save, frame }: Living): void {
  new ResizeObserver(() => {
    if (stage.clientWidth > 0 && stage.clientHeight > 0) resize(stage.clientWidth, stage.clientHeight)
  }).observe(stage)
  stage.addEventListener('pointerdown', unlockSound, { capture: true })
  setInterval(save, SAVE_EVERY_MS)
  // Phones often close a page without warning, so save as soon as it is hidden.
  document.addEventListener('visibilitychange', () => document.hidden && save())
  window.addEventListener('pagehide', save)
  let last = performance.now()
  const next = (at: number) => {
    frame(Math.min(0.1, (at - last) / 1000))
    last = at
    requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
}
