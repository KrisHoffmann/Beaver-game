import { BALANCE } from './balance'
import type { BaseState } from './base'
import { COLS, DAM_ROW, ROWS, type Tile } from './map'

export type Side = 'west' | 'east' | 'south'
export interface Front {
  side: Side
  at: Tile
}

/** Always the same number between 0 and 1 for the same night, so tracks can warn the player beforehand. */
const roll = (state: BaseState, salt: number): number =>
  Math.abs(Math.sin((state.nights + 1) * 127.1 + salt * 311.7 + state.place.length * 74.7) * 43758.5) % 1

/** Where raiders come from this night. The first night has one side; later ones have more, and they move around. */
export function frontsOf(state: BaseState): Front[] {
  if (state.rock.length) return []
  // A walled road keeps one side of the outpost closed.
  const sides: Side[] = state.link?.kind === 'road' ? ['east', 'south'] : ['west', 'east', 'south']
  const count = BALANCE.raid.frontsFromNight.filter((night) => state.nights + 1 >= night).length
  const first = Math.floor(roll(state, 0) * sides.length)
  return Array.from({ length: count }, (_, i) => {
    const side = sides[(first + i) % sides.length]!
    const along = roll(state, i + 1)
    const at = side === 'south'
      ? { x: Math.floor(4 + along * (COLS - 8)), y: ROWS - 1 }
      : { x: side === 'east' ? COLS - 1 : 0, y: Math.floor(DAM_ROW + 4 + along * (ROWS - DAM_ROW - 6)) }
    return { side, at }
  })
}
