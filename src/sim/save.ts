import { BALANCE } from './balance'
import { newBase, type BaseState, type Canal, type Kitchen } from './base'
import { ANIMALS, DISHES, GOODS, RAW_GOODS, type Dish, type RawGood } from './goods'
import { COLS, DAM_ROW, HUT_TILE, canDig, tileAt } from './map'

/** Raise this when the format changes, and convert older versions in `decodeSave`. */
export const SAVE_VERSION = 2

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
  if (file.version !== 1 && file.version !== SAVE_VERSION) return null
  const saved = file.version === 1 ? fromVersion1(file.state) : file.state
  const fresh = newBase(now)
  if (!Array.isArray(saved.canals) || saved.canals.length !== fresh.canals.length) return null

  // Buildings come from the map; only their contents come from the save.
  const buildings: unknown[] = Array.isArray(saved.buildings) ? saved.buildings : []
  return {
    damLevel: whole(saved.damLevel, 1, BALANCE.canalReach.length, 1),
    hutLevel: whole(saved.hutLevel, 1, BALANCE.repairSeconds.length, 1),
    stock: amounts(GOODS, saved.stock, BALANCE.storageCap),
    hearts: amounts(ANIMALS, saved.hearts, BALANCE.maxHearts),
    otterMet: saved.otterMet === true,
    kitchen: kitchen(saved.kitchen),
    canals: saved.canals.map((c, i) => (canDig(tileAt(i)) ? canal(c) : null)),
    buildings: fresh.buildings.map((b) => {
      const old = buildings.find(
        (o) => isRecord(o) && o.kind === b.kind && isRecord(o.tile) && o.tile.x === b.tile.x && o.tile.y === b.tile.y,
      )
      if (!isRecord(old)) return b
      return {
        ...b,
        input: whole(old.input, 0, BALANCE.sawInputBuffer, 0),
        output: whole(old.output, 0, BALANCE.outputBuffer, 0),
        passing: Array.isArray(old.passing) ? old.passing.filter(isRaw).slice(0, BALANCE.passBuffer) : [],
        work: number(old.work, 0, 60, 0),
        nextSide: whole(old.nextSide, 0, 3, 0) as Canal['dir'],
      }
    }),
    leaks: (Array.isArray(saved.leaks) ? saved.leaks : [])
      .filter(isRecord)
      .slice(0, BALANCE.maxLeaks)
      .map((l) => ({ x: whole(l.x, 0, COLS - 1, 0), repaired: number(l.repaired, 0, 60, 0) })),
    nextLeakIn: number(saved.nextLeakIn, 0, 600, fresh.nextLeakIn),
    beaver: isRecord(saved.beaver)
      ? {
          x: number(saved.beaver.x, 0, COLS - 1, HUT_TILE.x),
          y: number(saved.beaver.y, DAM_ROW, HUT_TILE.y, HUT_TILE.y),
        }
      : fresh.beaver,
    seed: number(saved.seed, -(2 ** 31), 2 ** 32, 1),
    // A save from "the future" (clock was changed) must not freeze the game.
    updatedAt: number(saved.updatedAt, 0, now, now),
  }
}

/** Version 1 had only logs and planks, stored as separate fields. */
const fromVersion1 = (old: Record<string, unknown>): Record<string, unknown> => ({
  ...old,
  stock: { log: old.logs, plank: old.planks },
})

function amounts<K extends string>(keys: readonly K[], value: unknown, max: number): Record<K, number> {
  const from = isRecord(value) ? value : {}
  return Object.fromEntries(keys.map((k) => [k, whole(from[k], 0, max, 0)])) as Record<K, number>
}

function kitchen(value: unknown): Kitchen {
  const from = isRecord(value) ? value : {}
  const cooking = isDish(from.cooking) ? from.cooking : null
  return {
    built: from.built === true,
    cooking,
    secondsLeft: cooking ? number(from.secondsLeft, 0, BALANCE.recipes[cooking].seconds, 0) : 0,
    ready: isDish(from.ready) ? from.ready : null,
  }
}

function canal(value: unknown): Canal | null {
  if (!isRecord(value) || !isDir(value.dir)) return null
  const item = value.item
  const valid = isRecord(item) && isRaw(item.kind) && isDir(item.from)
  return {
    dir: value.dir,
    inlets: Array.isArray(value.inlets) ? value.inlets.filter(isDir) : [],
    item: valid
      ? { kind: item.kind as RawGood, from: item.from as Canal['dir'], progress: number(item.progress, 0, 1, 0) }
      : null,
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isRaw = (v: unknown): v is RawGood => (RAW_GOODS as readonly unknown[]).includes(v)
const isDish = (v: unknown): v is Dish => (DISHES as readonly unknown[]).includes(v)
const isDir = (v: unknown): v is Canal['dir'] => v === 0 || v === 1 || v === 2 || v === 3

function number(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}
const whole = (v: unknown, min: number, max: number, fallback: number): number =>
  Math.floor(number(v, min, max, fallback))
