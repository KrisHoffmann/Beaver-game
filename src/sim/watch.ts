import { BALANCE } from './balance'
import type { BaseState, Building } from './base'
import { BUILDINGS, type BuildingKind } from './catalog'
import type { Tile } from './map'
import type { Fox, Raid } from './raid'
import { bonus, defence } from './village'

const REACH: Partial<Record<BuildingKind, readonly number[]>> = {
  tower: BALANCE.tower.range, catapult: BALANCE.catapult.range, hive: BALANCE.hive.range, beacon: BALANCE.beacon.range,
}
/** How many tiles a defensive building reaches. Null for everything else. */
export const reachOf = (kind: BuildingKind, level: number): number | null => REACH[kind]?.[Math.max(1, level) - 1] ?? null

const awake = (b: Building): boolean => b.level > 0 && !b.site?.repair
/** From the middle of a building. */
const far = (b: Building, to: Tile): number => {
  const half = (BUILDINGS[b.kind].size - 1) / 2
  return Math.hypot(b.x + half - to.x, b.y + half - to.y)
}
const covers = (b: Building, to: Tile): boolean => awake(b) && far(b, to) <= reachOf(b.kind, b.level)!

/** Bees make raiders slow. Several hives do not add up; the best one counts. */
export const slowedBy = (state: BaseState, fox: Tile): number =>
  state.buildings.reduce((slow, b) => (b.kind === 'hive' && covers(b, fox) ? Math.min(slow, BALANCE.hive.slow[b.level - 1]!) : slow), 1)

/** A signal fire helps the crews of towers and catapults around it to aim. */
export function lightOn(state: BaseState, tower: Building): number {
  const half = (BUILDINGS[tower.kind].size - 1) / 2
  const at = { x: tower.x + half, y: tower.y + half }
  return state.buildings.reduce((best, b) => (b.kind === 'beacon' && covers(b, at) ? Math.max(best, BALANCE.beacon.boost[b.level - 1]!) : best), 0)
}

/** Everything that throws. Mutates the draft. */
export function stepTowers(draft: BaseState, raid: Raid, seconds: number): void {
  for (const shot of raid.shots) {
    shot.flown += seconds / (shot.splash ? BALANCE.catapult.flightSeconds : BALANCE.tower.flightSeconds)
    const fox = raid.foxes.find((f) => f.id === shot.fox)
    if (shot.flown < 1 || !fox) continue
    const hit = shot.splash ? raid.foxes.filter((f) => Math.hypot(f.x - fox.x, f.y - fox.y) <= BALANCE.catapult.splash) : [fox]
    for (const f of hit) f.health -= shot.damage
  }
  raid.shots = raid.shots.filter((s) => s.flown < 1)
  for (const b of draft.buildings) {
    if ((b.kind !== 'tower' && b.kind !== 'catapult') || !awake(b)) continue
    b.work = Math.max(0, b.work - seconds)
    if (b.work > 0) continue
    // Aim at the one that has come furthest.
    const target = raid.foxes.filter((f) => f.health > 0 && covers(b, f)).sort((x: Fox, y: Fox) => x.path.length - y.path.length)[0]
    if (!target) continue
    const { damage, seconds: pause } = BALANCE[b.kind]
    b.work = pause
    raid.shots.push({ tower: b.id, fox: target.id, damage: damage[b.level - 1]! * defence(draft) * (1 + bonus(draft, 'tower') + lightOn(draft, b)), flown: 0, ...(b.kind === 'catapult' ? { splash: true } : {}) })
  }
}
