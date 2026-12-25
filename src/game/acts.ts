import { sfx } from '../sfx'
import type { BaseState } from '../sim/base'
import { repairBuildings, turnBuilding } from '../sim/build'
import { chooseCargo } from '../sim/factory'
import type { Dish, RawGood } from '../sim/goods'
import { reroute, setFilter, setFork } from '../sim/forks'
import type { Dir } from '../sim/map'
import { declineOrder, fillOrder } from '../sim/market'
import { cook, keepCooking } from '../sim/kitchen'
import { raiseGuild, staffGuild, type Trade } from '../sim/village'
import { rebuildWalls, upgradeWalls } from '../sim/walls'

/** Buttons that only change one place and make a sound. The sheet stays open. */
export function simpleAct(base: BaseState, name: string, detail: string, extra: string): [BaseState, () => void] | null {
  switch (name) {
    case 'staff': return [staffGuild(base, detail as Trade, extra === '1' ? 1 : -1), sfx.good]
    case 'teach': return [raiseGuild(base, detail as Trade), sfx.great]
    case 'repair': return [repairBuildings(base, detail === 'all' ? null : Number(detail)), sfx.good]
    case 'rebuild': return [rebuildWalls(base), sfx.good]
    case 'cook': return [cook(base, detail as Dish), sfx.good]
    case 'keep': return [keepCooking(base, detail as Dish), sfx.good]
    case 'cargo': return [chooseCargo(base, Number(detail), (extra || null) as RawGood | null), sfx.good]
    case 'turn': return [turnBuilding(base, Number(detail)), sfx.dig]
    case 'stronger': return [upgradeWalls(base, Number(detail), extra === 'all'), sfx.good]
    case 'order': return [fillOrder(base, Number(detail)), sfx.great]
    case 'decline': return [declineOrder(base, Number(detail)), sfx.tap]
    case 'fork': return [setFork(base, Number(detail), extra === '' ? null : (Number(extra) as Dir)), sfx.dig]
    case 'filter': return [setFilter(base, Number(detail), (extra || null) as RawGood | null), sfx.good]
    case 'reroute': return [reroute(base, Number(detail)), sfx.dig]
    default: return null
  }
}

