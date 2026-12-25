import type { BuildingKind, DecorKind } from '../sim/catalog'
import type { Dir, Tile } from '../sim/map'

/** What the player's finger does right now. */
export type Mode =
  | { kind: 'look' }
  | { kind: 'dig' }
  | { kind: 'clear' }
  /** Marking rock for the miners. */
  | { kind: 'mine' }
  | { kind: 'decor'; decor: DecorKind }
  /** Placing a new building, or moving the one with this id. */
  | { kind: 'place'; building: BuildingKind; at: Tile; moving: number | null; facing: Dir }
