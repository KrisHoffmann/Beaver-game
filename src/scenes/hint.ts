import { canRaiseDam, damCost, type BaseState } from '../sim/base'
import { missing } from '../sim/status'
import type { Tool } from './Hud'

/** One line of guidance for whatever the player can best do next. */
export function hintFor(state: BaseState, tool: Tool): string {
  if (tool === 'remove') return 'Tap or drag over canals to fill them in.'
  if (state.leaks.length > 0) return 'A leak! Far canals may run dry until your beaver plugs it.'
  if (canRaiseDam(state)) return 'You can raise the dam! Water will reach further.'
  const lacks = (kind: string, side: 'in' | 'out') =>
    state.buildings.some((b) => b.kind === kind && missing(state, b) === side)
  if (state.damLevel === 1) {
    if (lacks('sawmill', 'in')) return 'Drag from the trees to the sawmill to float logs there.'
    if (lacks('sawmill', 'out')) return 'Now drag from the sawmill to the red storage.'
    return 'Planks are on their way. Save up to raise the dam!'
  }
  if (lacks('trees', 'out')) return 'More trees have water now. Send their logs to the storage.'
  if (!damCost(state)) return 'The whole valley has water. Can you make it run better?'
  return 'Collect planks and logs to raise the dam again.'
}
