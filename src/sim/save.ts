import { BALANCE } from './balance'
import { makeBuilding, newBase, type BaseState, type Building, type Canal, type Kitchen } from './base'
import { JOBS, growFamily, newBeaver, type Beaver } from './beaver'
import { BUILDINGS, BUILDING_KINDS, DECOR_KINDS, FAMILY, type BuildingKind } from './catalog'
import { DISHES, FRIENDS, GOODS, RAW_GOODS, type RawGood } from './goods'
import { COLS, DAM_LEFT, DAM_RIGHT, DAM_ROW, FIRST_BUILD_ROW, ROWS, WILD_TREES, isLand, sameTile, tileAt, type Dir } from './map'

/** Raise this when the format changes, and convert older versions in `decodeSave`. */
export const SAVE_VERSION = 3
const MAX_STOCK = 9999

export function encodeSave(state: BaseState): string {
  return JSON.stringify({ version: SAVE_VERSION, state })
}

/** Rebuilds a state from saved text. Returns null when it is not a usable save. */
export function decodeSave(text: string, now: number): BaseState | null {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(file) || !isRecord(file.state)) return null
  if (file.version === 1 || file.version === 2) return fromSmallMap(file.state, now)
  return file.version === SAVE_VERSION ? read(file.state, now) : null
}

/** Versions 1 and 2 had a small fixed map. The goods and friendships move along; the village starts fresh. */
function fromSmallMap(old: Record<string, unknown>, now: number): BaseState {
  const fresh = newBase(now)
  const stock = amounts(GOODS, old.stock ?? { log: old.logs, plank: old.planks }, MAX_STOCK)
  for (const good of GOODS) stock[good] = Math.max(stock[good], fresh.stock[good])
  const hearts = isRecord(old.hearts) ? { otter: old.hearts.otter, village: old.hearts.beaver } : {}
  return {
    ...fresh,
    stock,
    damLevel: whole(old.damLevel, 1, 3, 1),
    hearts: amounts(FRIENDS, hearts, BALANCE.maxHearts),
    otterMet: old.otterMet === true,
  }
}

function read(saved: Record<string, unknown>, now: number): BaseState | null {
  const fresh = newBase(now)
  const buildings = list(saved.buildings).map(building).filter((b) => b !== null)
  if (list(saved.canals).length !== COLS * ROWS || !buildings.some((b) => b.kind === 'barn')) return null
  const state: BaseState = {
    damLevel: whole(saved.damLevel, 1, 3, 1),
    stock: amounts(GOODS, saved.stock, MAX_STOCK),
    hearts: amounts(FRIENDS, saved.hearts, BALANCE.maxHearts),
    otterMet: saved.otterMet === true,
    kitchen: kitchen(saved.kitchen),
    buildings,
    beavers: list(saved.beavers).map(beaver).filter((b) => b !== null && buildings.some((h) => h.id === b.home)) as Beaver[],
    trees: list(saved.trees).filter(isRecord)
      .map((t) => ({ x: whole(t.x, 0, COLS - 1, 0), y: whole(t.y, 0, ROWS - 1, 0), regrow: number(t.regrow, 0, 600, 0) }))
      .filter((t) => WILD_TREES.some((w) => sameTile(w, t))),
    canals: list(saved.canals).map((c, i) => (isLand(tileAt(i)) ? canal(c) : null)),
    decor: fresh.decor.map((_, i) => DECOR_KINDS.find((k) => k === list(saved.decor)[i]) ?? null),
    leaks: list(saved.leaks).filter(isRecord).slice(0, BALANCE.maxLeaks)
      .map((l) => ({ x: whole(l.x, DAM_LEFT, DAM_RIGHT, DAM_LEFT), repaired: number(l.repaired, 0, 60, 0) })),
    nextLeakIn: number(saved.nextLeakIn, 0, 600, fresh.nextLeakIn),
    // A raid is not saved: closing the game sends the foxes home.
    nights: whole(saved.nights, 0, 9999, 0),
    raid: null,
    report: null,
    nextId: whole(saved.nextId, 1, 1e9, 1),
    seed: number(saved.seed, -(2 ** 31), 2 ** 32, 1),
    // A save from "the future" (clock was changed) must not freeze the game.
    updatedAt: number(saved.updatedAt, 0, now, now),
  }
  // Ids must stay unique, and every lodge must have its family, whatever the save says.
  state.nextId = Math.max(state.nextId, ...[...state.buildings, ...state.beavers].map((o) => o.id + 1))
  for (const lodge of state.buildings) if (lodge.kind === 'lodge' && lodge.level > 0) growFamily(state, lodge)
  return state
}

function building(value: unknown): Building | null {
  if (!isRecord(value)) return null
  const kind = BUILDING_KINDS.find((k) => k === value.kind) as BuildingKind | undefined
  if (!kind) return null
  const { size, costs } = BUILDINGS[kind]
  const at = { x: whole(value.x, 0, COLS - size, 0), y: whole(value.y, FIRST_BUILD_ROW, ROWS - size, FIRST_BUILD_ROW) }
  const level = whole(value.level, 0, costs.length, 0)
  const site = isRecord(value.site)
    ? { trips: whole(value.site.trips, 1, 20, 3), done: whole(value.site.done, 0, 19, 0) }
    : level === 0 ? { trips: 1, done: 0 } : null
  return {
    ...makeBuilding(whole(value.id, 1, 1e9, 1), kind, at, level),
    site: level < costs.length ? site : null,
    input: whole(value.input, 0, BALANCE.sawInputBuffer, 0),
    output: whole(value.output, 0, BALANCE.outputBuffer, 0),
    passing: list(value.passing).filter(isRaw).slice(0, BALANCE.passBuffer),
    work: number(value.work, 0, 60, 0),
    nextExit: whole(value.nextExit, 0, 7, 0),
  }
}

/** Beavers keep who they are and what they carry; they simply pick a new task. */
function beaver(value: unknown): Beaver | null {
  if (!isRecord(value)) return null
  const at = { x: number(value.x, 0, COLS - 1, 20), y: number(value.y, DAM_ROW + 1, ROWS - 1, 13) }
  const resident = FAMILY[0]![0]!
  const carry = isRecord(value.carry) ? value.carry : null
  const good = carry?.good === 'log' || carry?.good === 'stone' ? carry.good : null
  const count = whole(carry?.count, 0, 20, 0)
  const base = newBeaver(whole(value.id, 1, 1e9, 1), whole(value.home, 1, 1e9, 1), at, resident)
  return {
    ...base,
    name: typeof value.name === 'string' ? value.name.replace(/[^\p{L} '-]/gu, '').slice(0, 16) || base.name : base.name,
    grown: value.grown !== false,
    job: JOBS.find((j) => j === value.job) ?? 'helper',
    carry: good && count > 0 ? { good, count } : null,
  }
}

function kitchen(value: unknown): Kitchen {
  const from = isRecord(value) ? value : {}
  const dish = (v: unknown) => DISHES.find((d) => d === v) ?? null
  const cooking = dish(from.cooking)
  return {
    cooking,
    secondsLeft: cooking ? number(from.secondsLeft, 0, BALANCE.recipes[cooking].seconds, 0) : 0,
    ready: dish(from.ready),
  }
}

function canal(value: unknown): Canal | null {
  if (!isRecord(value) || !isDir(value.dir)) return null
  const item = isRecord(value.item) ? value.item : {}
  return {
    dir: value.dir,
    inlets: list(value.inlets).filter(isDir),
    item: isRaw(item.kind) && isDir(item.from) ? { kind: item.kind, from: item.from, progress: number(item.progress, 0, 1, 0) } : null,
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const isRaw = (v: unknown): v is RawGood => (RAW_GOODS as readonly unknown[]).includes(v)
const isDir = (v: unknown): v is Dir => v === 0 || v === 1 || v === 2 || v === 3

function number(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}
const whole = (v: unknown, min: number, max: number, fallback: number): number =>
  Math.floor(number(v, min, max, fallback))

function amounts<K extends string>(keys: readonly K[], value: unknown, max: number): Record<K, number> {
  const from = isRecord(value) ? value : {}
  return Object.fromEntries(keys.map((k) => [k, whole(from[k], 0, max, 0)])) as Record<K, number>
}
