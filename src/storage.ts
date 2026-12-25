import type { Realm } from './sim/realm'
import { decodeSave, encodeSave } from './sim/save'

const KEY = 'beaver-game-save'

// Browser storage can be missing or full; the game then simply runs without saving.
export function loadGame(now: number): Realm | null {
  try {
    const text = localStorage.getItem(KEY)
    return text === null ? null : decodeSave(text, now)
  } catch {
    return null
  }
}

export function saveGame(state: Realm): void {
  try {
    localStorage.setItem(KEY, encodeSave(state))
  } catch {
    // Nothing useful to do; the next save tries again.
  }
}

const INTRO = 'beaver-game-intro'
let met = false
/** True once per device, for a village that has yet to be built. */
export function needsIntro({ places: { valley } }: Realm): boolean {
  if (met) return false
  met = true
  if (valley.damLevel > 1 || valley.buildings.some((b) => b.kind === 'sawmill')) return false
  try {
    if (localStorage.getItem(INTRO)) return false
    localStorage.setItem(INTRO, '1')
  } catch {
    // Without storage the introduction simply shows every time.
  }
  return true
}
