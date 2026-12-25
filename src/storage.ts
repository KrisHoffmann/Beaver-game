import type { Realm } from './sim/realm'
import { mayPlay } from './tab'
import { decodeSave, encodeSave } from './sim/save'

const KEY = 'beaver-game-village'
/** Until 2026-12-25. Tabs with that version may still write here, so it is only read when there is nothing newer. */
const OLD_KEY = 'beaver-game-save'

// Browser storage can be missing or full; the game then simply runs without saving.
export function loadGame(now: number): Realm | null {
  try {
    const text = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY)
    return text === null ? null : decodeSave(text, now)
  } catch {
    return null
  }
}

export function saveGame(state: Realm): void {
  if (!mayPlay()) return
  try {
    localStorage.setItem(KEY, encodeSave(state))
  } catch {
    // Nothing useful to do; the next save tries again.
  }
}

const INTRO = 'beaver-game-intro'
const NEWS_SEEN = 'beaver-game-news'
/** Raise this with every update that players should hear about, and rewrite src/ui/news.ts. */
const NEWS = 2
let met = false
let read = NEWS - 1
/** The last update this player had read about when the game started. */
export const readUpTo = (): number => read

/** What to open first: the introduction for a new village, the news for one that existed before an update. Once per device. */
export function greeting({ places: { valley } }: Realm): 'intro:0' | 'news:0' | null {
  if (met) return null
  met = true
  const fresh = valley.damLevel === 1 && !valley.buildings.some((b) => b.kind === 'sawmill')
  try {
    const seen = Number(localStorage.getItem(NEWS_SEEN) ?? 0)
    const known = localStorage.getItem(INTRO) !== null
    localStorage.setItem(NEWS_SEEN, String(NEWS))
    if (!fresh && seen < NEWS) read = seen
    if (!fresh) return seen < NEWS ? 'news:0' : null
    localStorage.setItem(INTRO, '1')
    return known ? null : 'intro:0'
  } catch {
    // Without storage only the introduction shows, every time.
    return fresh ? 'intro:0' : null
  }
}
