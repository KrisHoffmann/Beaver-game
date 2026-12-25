import { FAMILY, type Resident } from './catalog'
import type { Good } from './goods'
import type { Tile } from './map'

/** Helpers do a bit of everything; the others are faster at their own trade. */
export type Job = 'helper' | 'builder' | 'lumberjack' | 'miner' | 'guard'
export const JOBS: readonly Job[] = ['helper', 'builder', 'lumberjack', 'miner', 'guard']

export type Task =
  | { kind: 'chop' | 'mine'; at: Tile }
  | { kind: 'store' | 'stroll' }
  | { kind: 'fetch' | 'build'; site: number }
  | { kind: 'repair'; leak: number }

export interface Beaver extends Resident, Tile {
  id: number
  name: string
  /** Id of the lodge this beaver lives in. */
  home: number
  job: Job
  path: Tile[]
  task: Task | null
  carry: { good: Good; count: number } | null
  /** Seconds of work done on the current task. */
  work: number
  /** Seconds to rest before choosing something new. */
  rest: number
}

const NAMES = ['Benny', 'Willow', 'Alder', 'Hazel', 'Rowan', 'Bramble', 'Aspen', 'Juniper', 'Birch', 'Clover', 'Moss', 'Fern']

export const newBeaver = (id: number, home: number, tile: Tile, resident: Resident, count = 0): Beaver => ({
  id, home, ...resident, x: tile.x, y: tile.y,
  name: NAMES[count % NAMES.length]!,
  job: 'helper', path: [], task: null, carry: null, work: 0, rest: 0,
})

/** Give a grown beaver another job. It drops what it was doing, but keeps what it carries. */
export function assignJob<S extends { beavers: Beaver[] }>(state: S, id: number, job: Job): S {
  if (!state.beavers.some((b) => b.id === id && b.grown && b.job !== job)) return state
  const beavers = state.beavers.map((b) => (b.id === id ? { ...b, job, task: null, path: [], work: 0, rest: 0 } : b))
  return { ...state, beavers }
}

/** After a lodge was upgraded: the family grows, children grow up and outfits improve. */
export function growFamily(draft: { beavers: Beaver[]; nextId: number }, lodge: { id: number; level: number } & Tile): void {
  const family = draft.beavers.filter((b) => b.home === lodge.id)
  FAMILY[lodge.level - 1]?.forEach((resident, i) => {
    const member = family[i]
    if (member) Object.assign(member, resident)
    else draft.beavers.push(newBeaver(draft.nextId++, lodge.id, { x: lodge.x, y: lodge.y + 2 }, resident, draft.beavers.length))
  })
}
