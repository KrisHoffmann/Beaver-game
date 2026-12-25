import type { Fork } from './forks'
import { newMarket, type Market } from './market'
import { BALANCE } from './balance'
import { BUILDINGS, type BuildingKind, type DecorKind } from './catalog'
import { GOODS, emptyStock, type Amounts, type Dish, type Friend, type Good, type RawGood } from './goods'
import { LANDS, type PlaceId, type PlantKind } from './lands'
import { bonus, heartPower, newShared, type Shared } from './village'
import { COLS, DAM_LEFT, DAM_RIGHT, DAM_ROW, ROWS, isLand, sameTile, tileIndex, type Dir, type Tile } from './map'
import { newBeaver, type Beaver } from './beaver'
import type { NightReport, Raid } from './raid'

export interface FloatingItem {
  kind: RawGood
  /** 0 = entering the tile, 1 = ready to leave it. */
  progress: number
  /** Side of the tile the item came in from. */
  from: Dir
}

export interface Canal {
  dir: Dir
  /** Sides on which a building was deliberately connected to feed this canal. */
  inlets: Dir[]
  item: FloatingItem | null
  fork: Fork | null
}

export interface Building extends Tile {
  id: number
  /** Quarter turns. Only for the looks: canals connect on every side. */
  facing: Dir
  kind: BuildingKind
  /** 0 while it is being built for the first time. */
  level: number
  /** Building work in progress: trips with material done, out of the total. */
  site: { done: number; trips: number; /** Fixing damage instead of adding a level. */ repair?: boolean; /** Broken: nothing happens until the player pays. */ owed?: boolean } | null
  /** Goods waiting to be used. */
  holds: Partial<Record<RawGood, number>>
  /** What a dock puts on the canal. */
  ships: RawGood | null
  /** Finished items waiting for room on a canal. */
  output: number
  /** Goods this machine does not need, floating through to its outgoing canal. */
  passing: RawGood[]
  /** Seconds of work done on the current item. */
  work: number
  /** Next exit to try, so several outgoing canals take turns. */
  nextExit: number
}

export interface Leak {
  /** Column of the dam. */
  x: number
  repaired: number
}

export interface Tree extends Tile {
  kind: PlantKind
  /** Seconds until it has grown back; 0 when it can be felled. */
  regrow: number
}

export interface Kitchen {
  cooking: Dish | null
  secondsLeft: number
  /** Finished dish on the windowsill, waiting to be picked up. */
  ready: Dish | null
  /** Goes straight to the barn, and is cooked again as long as there are goods. */
  again: Dish | null
}

/** How an outpost is connected to the valley. */
export interface Link {
  kind: 'tunnel' | 'road'
  level: number
}

/** One place where animals live, with everything in it. */
export interface BaseState {
  place: PlaceId
  /** The same in every place. */
  shared: Shared
  /** Per tile: 0 open, 1 solid rock, 2 rock marked for digging. Empty where there is no rock. */
  rock: number[]
  /** For outposts: the connection, and what travels along it. */
  link: Link | null
  flow: Partial<Record<Good, 'home' | 'out'>>
  /** For outposts: seconds until raiders come by themselves. */
  threat: number | null
  /** For outposts: lost nights it can still take. */
  hold: number
  /** For outposts: homes of the animals that fled to the valley, one entry each. */
  away: number[]
  damLevel: number
  stock: Record<Good, number>
  hearts: Record<Friend, number>
  otterMet: boolean
  kitchen: Kitchen
  buildings: Building[]
  beavers: Beaver[]
  trees: Tree[]
  /** Both indexed by `tileIndex`. */
  canals: (Canal | null)[]
  decor: (DecorKind | null)[]
  /** Walls that raiders broke and that can be put back. */
  rubble: { at: number; kind: DecorKind }[]
  /** For a big valley: seconds until thieves come by daylight. */
  prowl: number
  /** Seconds since the first spring. */
  calendar: number
  market: Market
  leaks: Leak[]
  nextLeakIn: number
  /** Nights won so far. Every night is harder than the last. */
  nights: number
  raid: Raid | null
  /** How the last night went, until the player has read it. */
  report: NightReport | null
  nextId: number
  /** State of the random generator, so a replay gives the same result. */
  seed: number
  /** Epoch milliseconds up to which this state has been simulated. */
  updatedAt: number
}

export const makeBuilding = (id: number, kind: BuildingKind, tile: Tile, level: number): Building => ({
  id, kind, x: tile.x, y: tile.y, level, facing: 0, site: null, holds: {}, ships: null, output: 0, passing: [], work: 0, nextExit: 0,
})

export function newBase(now: number, seed = 1): BaseState {
  return {
    place: 'valley',
    shared: newShared(),
    rock: [],
    link: null,
    flow: {},
    threat: null,
    rubble: [],
    prowl: BALANCE.day.seconds,
    calendar: 0,
    market: newMarket(),
    hold: BALANCE.outpost.hold,
    away: [],
    damLevel: 1,
    stock: { ...emptyStock(), ...BALANCE.startStock },
    hearts: { village: 0, otter: 0, walrus: 0 },
    otterMet: false,
    kitchen: { cooking: null, secondsLeft: 0, ready: null, again: null },
    buildings: [
      makeBuilding(1, 'lodge', { x: 17, y: 11 }, 1),
      makeBuilding(2, 'barn', { x: 21, y: 14 }, 1),
      makeBuilding(3, 'holt', { x: 26, y: 10 }, 1),
    ],
    beavers: [newBeaver(4, 1, { x: 18, y: 13 }, { grown: true, tier: 1 })],
    trees: LANDS.valley.plants.map((t) => ({ ...t, regrow: 0 })),
    canals: Array.from({ length: COLS * ROWS }, () => null),
    decor: Array.from({ length: COLS * ROWS }, () => null),
    leaks: [],
    nextLeakIn: BALANCE.leakEverySeconds[0]!,
    nights: 0,
    raid: null,
    report: null,
    nextId: 5,
    seed,
    updatedAt: now,
  }
}

export const covers = (b: Building, { x, y }: Tile): boolean => {
  const { size } = BUILDINGS[b.kind]
  return x >= b.x && x < b.x + size && y >= b.y && y < b.y + size
}
export const buildingOn = (state: BaseState, tile: Tile): Building | null =>
  state.buildings.find((b) => covers(b, tile)) ?? null

export const isRock = (state: BaseState, tile: Tile): boolean => (state.rock[tileIndex(tile)] ?? 0) > 0
const isWild = (state: BaseState, tile: Tile): boolean =>
  isRock(state, tile) || LANDS[state.place].deposits.some((b) => sameTile(b, tile)) || state.trees.some((t) => sameTile(t, tile))

/** Open ground or an existing canal. */
export function canDig(state: BaseState, tile: Tile): boolean {
  if (!isLand(tile) || state.decor[tileIndex(tile)]) return false
  return state.canals[tileIndex(tile)] !== null || (!buildingOn(state, tile) && !isWild(state, tile))
}
/** Nothing here at all. */
export const isFree = (state: BaseState, tile: Tile): boolean =>
  canDig(state, tile) && state.canals[tileIndex(tile)] === null

const NO_CANAL: readonly BuildingKind[] = ['lodge', 'burrow', 'stable', 'den', 'kitchen', 'tower', 'guild', 'hive', 'catapult', 'beacon']
/** Finished buildings that canals can connect to. The kitchen works straight from storage. */
export function machineOn(state: BaseState, tile: Tile): Building | null {
  const building = buildingOn(state, tile)
  return building && building.level > 0 && !NO_CANAL.includes(building.kind) ? building : null
}
export const isSource = (building: Building | null): boolean =>
  building !== null && (building.kind === 'nursery' || building.kind === 'berries' || building.kind === 'holt' || building.kind === 'walrus' || building.kind === 'dock')

/** A higher dam waters more land; open leaks take some of it back. */
export function hasWater(state: BaseState, { x, y }: Tile): boolean {
  if (y <= DAM_ROW) return false
  const loss = state.leaks.length * BALANCE.leakLoss
  const size = (sizes: number[]) => Math.max(sizes[0]!, (sizes[state.damLevel - 1] ?? 0) - loss)
  const across = (x - (DAM_LEFT + DAM_RIGHT) / 2) / size(BALANCE.waterWidth)
  const down = (y - DAM_ROW) / size(BALANCE.waterDepth)
  return across * across + down * down <= 1
}
/** Machines need water on at least their upper left tile. */
export const isActive = (state: BaseState, b: Building): boolean =>
  b.level > 0 && !b.site?.repair && hasWater(state, b) && (b.kind !== 'holt' || otterHere(state))

export const otterHere = (state: BaseState): boolean =>
  state.place === 'valley' && state.damLevel >= BALANCE.otterFromDamLevel
export const canalSpeed = (state: BaseState): number =>
  (BALANCE.canalSpeedBase + BALANCE.canalSpeedPerLevel * state.damLevel + BALANCE.otterSpeedPerHeart * heartPower(state, 'otter')) * (1 + bonus(state, 'canal'))

/** Storage per good. Every barn adds its own space. */
export const storageCap = (state: BaseState): number =>
  state.buildings.reduce((sum, b) => sum + (b.kind === 'barn' ? (BALANCE.barnSpace[b.level - 1] ?? 0) : 0), 0)

export const canPay = (state: BaseState, cost: Amounts): boolean =>
  GOODS.every((good) => state.stock[good] >= (cost[good] ?? 0))

export function pay(state: BaseState, cost: Amounts): BaseState {
  const stock = { ...state.stock }
  for (const good of GOODS) stock[good] -= cost[good] ?? 0
  return { ...state, stock }
}

/** Cost of the next dam level, or null at the maximum. */
export const damCost = (state: BaseState): Amounts | null => BALANCE.damCosts[state.damLevel - 1] ?? null

/** Nights still to survive before the dam can grow. */
export const damNightsLeft = (state: BaseState): number => Math.max(0, (BALANCE.damNights[state.damLevel - 1] ?? 0) - state.nights)
export function canRaiseDam(state: BaseState): boolean {
  const cost = damCost(state)
  return cost !== null && damNightsLeft(state) === 0 && canPay(state, cost)
}

/** Returns the same state when the upgrade is not possible. */
export function raiseDam(state: BaseState): BaseState {
  const cost = damCost(state)
  if (!cost || !canRaiseDam(state)) return state
  return { ...pay(state, cost), damLevel: state.damLevel + 1 }
}
