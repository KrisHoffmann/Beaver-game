import { FAMILY, HOMES, type BuildingKind, type Resident, type Species } from './catalog'
import type { Good } from './goods'
import type { PlaceId } from './lands'
import type { Tile } from './map'

/** Helpers do a bit of everything; the others are faster at their own trade. */
export type Job = 'helper' | 'builder' | 'lumberjack' | 'miner' | 'gatherer' | 'guard'
export const JOBS: readonly Job[] = ['helper', 'builder', 'lumberjack', 'miner', 'gatherer', 'guard']

export type Task =
  | { kind: 'chop' | 'mine' | 'pick' | 'dig'; at: Tile }
  | { kind: 'store' | 'stroll' }
  | { kind: 'fetch' | 'build'; site: number }
  | { kind: 'repair'; leak: number }

export interface Beaver extends Resident, Tile {
  id: number
  name: string
  species: Species
  /** Work done per trade. Practice makes a specialist. */
  practice: Partial<Record<Job, number>>
  /** Id of the lodge this beaver lives in. */
  home: number
  job: Job
  path: Tile[]
  task: Task | null
  carry: { good: Good; count: number } | null
  /** Seconds of work done on the current task. */
  work: number
  /** 1 is well fed, 0 is hungry. */
  food: number
  /** Seconds to rest before choosing something new. */
  rest: number
  /** Sent by a friend, to stand guard for a few nights. */
  guest?: { from: string; nights: number }
  /** Fled to the valley from this outpost, where it lived in this home. */
  from?: { place: PlaceId; home: number }
}

const NAMES = ['Benny', 'Willow', 'Alder', 'Hazel', 'Rowan', 'Bramble', 'Aspen', 'Juniper', 'Birch', 'Clover', 'Moss', 'Fern', 'Poppy', 'Bruno', 'Olga', 'Tundra', 'Digby', 'Pebble', 'Mabel', 'Otis', 'Sage', 'Flint', 'Ivy', 'Barley', 'Nell', 'Tuck']

export const nameOf = (count: number): string => NAMES[count % NAMES.length]!

export const newBeaver = (id: number, home: number, tile: Tile, resident: Resident, count = 0, species: Species = 'beaver'): Beaver => ({
  id, home, species, practice: {}, ...resident, x: tile.x, y: tile.y,
  name: nameOf(count),
  job: 'helper', path: [], task: null, carry: null, work: 0, food: 1, rest: 0,
})

/** Give a grown beaver another job. It drops what it was doing, but keeps what it carries. */
export function assignJob<S extends { beavers: Beaver[] }>(state: S, id: number, job: Job): S {
  if (!state.beavers.some((b) => b.id === id && b.grown && !b.guest && b.job !== job)) return state
  const beavers = state.beavers.map((b) => (b.id === id ? { ...b, job, task: null, path: [], work: 0, rest: 0 } : b))
  return { ...state, beavers }
}

/** After a lodge was upgraded: the family grows, children grow up and outfits improve. */
export function growFamily(draft: { beavers: Beaver[]; nextId: number; away: number[] }, lodge: { id: number; level: number; kind: BuildingKind } & Tile): void {
  // A family that is torn apart waits for the others before anything changes.
  if (draft.away.includes(lodge.id)) return
  const family = draft.beavers.filter((b) => b.home === lodge.id).sort((a, b) => Number(b.grown) - Number(a.grown) || b.tier - a.tier)
  FAMILY[lodge.level - 1]?.forEach((resident, i) => {
    const member = family[i]
    if (member) Object.assign(member, resident)
    else draft.beavers.push(newBeaver(draft.nextId++, lodge.id, { x: lodge.x, y: lodge.y + 2 }, resident, draft.beavers.length, HOMES[lodge.kind]))
  })
}
