import { BALANCE } from './balance'
import { newBase, type BaseState, type Canal } from './base'
import { COLS, DAM_ROW, HUT_TILE, canDig, tileAt } from './map'

/** Raise this when the format changes, and convert older versions in `decodeSave`. */
export const SAVE_VERSION = 1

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
  if (!isRecord(file) || file.version !== SAVE_VERSION || !isRecord(file.state)) return null
  const saved = file.state
  const fresh = newBase(now)
  if (!Array.isArray(saved.canals) || saved.canals.length !== fresh.canals.length) return null

  // Buildings come from the map; only their contents come from the save.
  const buildings: unknown[] = Array.isArray(saved.buildings) ? saved.buildings : []
  return {
    damLevel: whole(saved.damLevel, 1, BALANCE.canalReach.length, 1),
    hutLevel: whole(saved.hutLevel, 1, BALANCE.repairSeconds.length, 1),
    logs: whole(saved.logs, 0, BALANCE.storageCap, 0),
    planks: whole(saved.planks, 0, BALANCE.storageCap, 0),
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

function canal(value: unknown): Canal | null {
  if (!isRecord(value) || !isDir(value.dir)) return null
  const item = value.item
  const valid = isRecord(item) && (item.kind === 'log' || item.kind === 'plank') && isDir(item.from)
  return {
    dir: value.dir,
    inlets: Array.isArray(value.inlets) ? value.inlets.filter(isDir) : [],
    item: valid
      ? { kind: item.kind as 'log' | 'plank', from: item.from as Canal['dir'], progress: number(item.progress, 0, 1, 0) }
      : null,
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isDir = (v: unknown): v is Canal['dir'] => v === 0 || v === 1 || v === 2 || v === 3

function number(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}
const whole = (v: unknown, min: number, max: number, fallback: number): number =>
  Math.floor(number(v, min, max, fallback))
