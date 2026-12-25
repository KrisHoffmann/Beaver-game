import { BALANCE } from './balance'
import type { BaseState } from './base'
import type { Beaver } from './beaver'
import type { Tile } from './map'
import type { Fox, Raid } from './raid'
import { bonus, defence, practise, workSpeed } from './village'
import { findPath, stride } from './walk'

const gap = (a: Tile, b: Tile): number => Math.hypot(a.x - b.x, a.y - b.y)

export function stepGuard(draft: BaseState, raid: Raid, guard: Beaver, seconds: number): void {
  const G = BALANCE.guard
  const own = (raid.guards[guard.id] ??= { wait: 0, bruises: 0 })
  // Talent, practice and guild count fully; charms and friends help everybody.
  const skill = (workSpeed(draft, guard, 'guard') / (1 + BALANCE.speedPerTier * (guard.tier - 1)) / BALANCE.tradeBonus) * defence(draft) * (1 + bonus(draft, 'guard'))
  const toughness = G.bruises + G.bruisesPerTier * (guard.tier - 1) + (guard.species === 'bear' ? 5 : 0)
  own.wait = Math.max(0, own.wait - seconds)
  const fox = raid.foxes.reduce<Fox | null>((best, f) => (f.health > 0 && (!best || gap(guard, f) < gap(guard, best)) ? f : best), null)
  if (!fox) return
  if (gap(guard, fox) <= G.reach) {
    guard.path = []
    if (own.wait > 0) return
    own.wait = G.seconds
    fox.health -= (G.damage + G.damagePerTier * (guard.tier - 1)) * skill
    practise(guard, 'guard', BALANCE.skill.perHit)
    // Foxes fight back. A guard that has had enough sits down for a while.
    own.bruises += fox.chief ? 2 : 1
    if (own.bruises < toughness) return
    own.bruises = 0
    guard.rest = G.dizzySeconds
    return
  }
  if (own.wait <= 0 || guard.path.length === 0) {
    guard.path = findPath(draft, guard, (t) => gap(t, fox) <= G.reach * 0.8) ?? []
    own.wait = 0.5
  }
  const next = guard.path[0]
  if (next && stride(guard, next, BALANCE.walkSpeed * G.speed * seconds)) guard.path.shift()
}

export function stepTowers(draft: BaseState, raid: Raid, seconds: number): void {
  const T = BALANCE.tower
  for (const shot of raid.shots) {
    shot.flown += seconds / T.flightSeconds
    const fox = raid.foxes.find((f) => f.id === shot.fox)
    if (shot.flown >= 1 && fox) fox.health -= shot.damage
  }
  raid.shots = raid.shots.filter((s) => s.flown < 1)
  for (const tower of draft.buildings) {
    if (tower.kind !== 'tower' || tower.level === 0 || tower.site?.repair) continue
    tower.work = Math.max(0, tower.work - seconds)
    if (tower.work > 0) continue
    // Aim at the fox that has come furthest.
    const near = raid.foxes.filter((f) => f.health > 0 && gap(tower, f) <= T.range[tower.level - 1]!)
    const fox = near.sort((a, b) => a.path.length - b.path.length)[0]
    if (!fox) continue
    tower.work = T.seconds
    raid.shots.push({ tower: tower.id, fox: fox.id, damage: T.damage[tower.level - 1]! * defence(draft) * (1 + bonus(draft, 'tower')), flown: 0 })
  }
}

