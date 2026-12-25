import type { BaseState } from '../sim/base'
import { RAW_GOODS, type RawGood } from '../sim/goods'

const WORDS: Record<RawGood, string> = { log: 'logs', plank: 'planks', fish: 'fish', berry: 'berries' }
export const NOTHING_EARNED = 'Benny kept an eye on the dam while you were away.'

/** "12 planks, 4 fish and 9 berries" */
export function earned(before: BaseState, after: BaseState): string {
  const parts = RAW_GOODS.map((good) => [after.stock[good] - before.stock[good], good] as const)
    .filter(([count]) => count > 0)
    .map(([count, good]) => `${count} ${WORDS[good]}`)
  if (parts.length === 0) return NOTHING_EARNED
  return parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}
