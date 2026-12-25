import { canPay, damCost, otterHere, type BaseState } from '../sim/base'
import { BALANCE } from '../sim/balance'
import type { Animal } from '../sim/goods'
import { missing } from '../sim/status'
import type { Tool } from './Ui'

export interface Hint {
  who: Animal
  text: string
}

/** One line of guidance for whatever the player can best do next. */
export function hintFor(state: BaseState, tool: Tool): Hint {
  const beaver = (text: string): Hint => ({ who: 'beaver', text })
  const otter = (text: string): Hint => ({ who: 'otter', text })
  if (tool === 'remove') return beaver('Tap or drag over a canal to fill it in.')
  if (state.leaks.length > 0) return beaver('A leak! I’m on it. Far canals may run dry for a moment.')

  const lacks = (kind: string, side: 'in' | 'out') =>
    state.buildings.some((b) => b.kind === kind && missing(state, b) === side)
  const cost = damCost(state)
  if (state.damLevel === 1) {
    if (cost && canPay(state, cost)) return beaver('Enough planks! Let’s raise the dam and grow our pond.')
    if (lacks('sawmill', 'in')) return beaver('Drag from the trees to the sawmill to float logs there.')
    if (lacks('sawmill', 'out')) return beaver('Now drag from the sawmill to the red barn.')
    return beaver('Planks are on their way. Save up to raise the dam!')
  }
  const { kitchen, stock, hearts } = state
  if (kitchen.ready) return beaver('Something smells good! Tap the kitchen.')
  if (otterHere(state) && hearts.otter === 0) {
    if (stock.pie > 0) return otter('Is that a fish pie? For me? Tap me!')
    if (kitchen.cooking === 'pie') return otter('Mmm, I can smell it from here…')
    if (lacks('otter', 'out')) return otter('I caught fish! Dig a canal from my home to the barn.')
    if (lacks('berries', 'out')) return otter('Berries go great with fish. Join them to any canal to the barn.')
    if (!kitchen.built) return otter('Could you build that kitchen? I dream of fish pie.')
    if (canPay(state, BALANCE.recipes.pie.needs)) return otter('Fish and berries, all there! Tap the kitchen.')
    return otter('A fish pie needs 3 fish and 3 berries.')
  }
  if (cost && canPay(state, cost)) return beaver('We can raise the dam again!')
  if (lacks('trees', 'out')) return beaver('Those lower trees are green now. Their logs can join the canal.')
  if (stock.jam > 0 && hearts.beaver < BALANCE.maxHearts) return beaver('Is that berry jam? I love berry jam. Tap me!')
  if (!cost) return beaver('What a valley! Spoil us with pie and jam to win all our hearts.')
  return beaver('Lovely work. Keep the goods floating!')
}
