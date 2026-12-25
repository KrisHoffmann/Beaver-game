import { BALANCE } from './balance'
import type { BaseState } from './base'
import { COLS, DAM_ROW, HUT_TILE } from './map'

/** Leaks appear, and the repair beaver walks over to plug them. Mutates the draft. */
export function stepDam(draft: BaseState, seconds: number): void {
  if (draft.damLevel >= BALANCE.leakFromDamLevel) {
    draft.nextLeakIn -= seconds
    if (draft.nextLeakIn <= 0) {
      draft.nextLeakIn = BALANCE.leakEverySeconds[draft.damLevel - 1] ?? 60
      springLeak(draft)
    }
  }
  moveBeaver(draft, seconds)
}

function springLeak(draft: BaseState): void {
  if (draft.leaks.length >= BALANCE.maxLeaks) return
  const free = Array.from({ length: COLS }, (_, x) => x).filter((x) => !draft.leaks.some((l) => l.x === x))
  const x = free[Math.floor(random(draft) * free.length)]
  if (x !== undefined) draft.leaks.push({ x, repaired: 0 })
}

function moveBeaver(draft: BaseState, seconds: number): void {
  const { beaver } = draft
  const distance = (x: number) => Math.abs(x - beaver.x)
  const leak = [...draft.leaks].sort((a, b) => distance(a.x) - distance(b.x))[0]
  const goal = leak ? { x: leak.x, y: DAM_ROW } : HUT_TILE

  const dx = goal.x - beaver.x
  const dy = goal.y - beaver.y
  const left = Math.hypot(dx, dy)
  const stride = (BALANCE.beaverSpeed[draft.hutLevel - 1] ?? 1) * seconds
  if (left > stride) {
    beaver.x += (dx / left) * stride
    beaver.y += (dy / left) * stride
    return
  }
  beaver.x = goal.x
  beaver.y = goal.y
  if (!leak) return
  leak.repaired += seconds
  const needed = BALANCE.repairSeconds[draft.hutLevel - 1] ?? 1
  if (leak.repaired >= needed * (1 - BALANCE.beaverRepairPerHeart * draft.hearts.beaver)) {
    draft.leaks = draft.leaks.filter((l) => l !== leak)
  }
}

/** Small seeded generator (mulberry32): same seed, same leaks. */
function random(draft: BaseState): number {
  draft.seed = (draft.seed + 0x6d2b79f5) | 0
  let t = draft.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
