import { BALANCE } from './balance'
import type { BaseState } from './base'
import { DAM_LEFT, DAM_RIGHT } from './map'
import { random } from './random'

/** Now and then the dam springs a leak. Mutates the draft. */
export function stepDam(draft: BaseState, seconds: number): void {
  if (draft.damLevel < BALANCE.leakFromDamLevel) return
  draft.nextLeakIn -= seconds
  if (draft.nextLeakIn > 0) return
  draft.nextLeakIn = BALANCE.leakEverySeconds[draft.damLevel - 1] ?? 60
  if (draft.leaks.length >= BALANCE.maxLeaks) return
  const x = DAM_LEFT + 1 + Math.floor(random(draft) * (DAM_RIGHT - DAM_LEFT - 1))
  if (!draft.leaks.some((l) => l.x === x)) draft.leaks.push({ x, repaired: 0 })
}
