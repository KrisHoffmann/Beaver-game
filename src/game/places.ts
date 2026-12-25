import type { BaseState } from '../sim/base'
import { DAM_LEFT, DAM_RIGHT, DAM_ROW, tileIndex } from '../sim/map'
import type { Sheet } from '../ui/sheets'
import type { World } from '../world/World'
import type { Screen } from './Controls'
import type { Tools } from './Tools'

/** The sheet for whatever is at a point of the screen, apart from buildings and animals. */
export function sheetAt(world: World, tools: Tools, base: BaseState, at: Screen): Sheet | null {
  const water = world.onWater(base, at.x, at.y)
  if (water) return water === 'market' ? 'market' : 'project'
  const wall = tools.barrierAt(at)
  if (wall !== null) return `wall:${wall}`
  const tile = tools.tileAt(at)
  if (tile && base.canals[tileIndex(tile)]) return `canal:${tileIndex(tile)}`
  const p = world.rig.ground(at.x, at.y)
  const mouth = p && world.portals.at(p.x, p.z)
  if (mouth) return `link:${mouth}`
  return p && p.x > DAM_LEFT && p.x < DAM_RIGHT + 1 && p.z > DAM_ROW - 2 && p.z < DAM_ROW + 1 ? 'dam' : null
}

/** Where to look so that a building and its circle stay in view next to the open sheet: at the side on a laptop, below on a phone. */
export const besideSheet = ({ x, y }: { x: number; y: number }): [number, number] => (matchMedia('(min-width: 900px)').matches ? [x + 6, y + 0.5] : [x + 0.5, y + 5])
