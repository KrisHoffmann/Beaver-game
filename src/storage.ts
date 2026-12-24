import type { BaseState } from './sim/base'
import { decodeSave, encodeSave } from './sim/save'

const KEY = 'beaver-game-save'

// Browser storage can be missing or full; the game then simply runs without saving.
export function loadGame(now: number): BaseState | null {
  try {
    const text = localStorage.getItem(KEY)
    return text === null ? null : decodeSave(text, now)
  } catch {
    return null
  }
}

export function saveGame(state: BaseState): void {
  try {
    localStorage.setItem(KEY, encodeSave(state))
  } catch {
    // Nothing useful to do; the next save tries again.
  }
}
