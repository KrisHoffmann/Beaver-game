import { storageCap, type BaseState } from '../sim/base'
import { DISHES, GOODS, type Dish, type Good } from '../sim/goods'
import { foodPerMinute } from '../sim/hunger'
import { pic, sign } from './pics'
import type { Rates } from './rates'
import { GOOD_NAMES } from './words'

const BASICS: readonly Good[] = ['log', 'plank', 'stone']
const GROUPS: [string, readonly Good[]][] = [
  ['Village', ['log', 'plank', 'stone', 'herb']],
  ['Food', ['fish', 'berry', 'clam']],
  ['Ore', ['iron', 'gold', 'crystal']],
  ['Made in workshops', ['crate', 'tool', 'wheel']],
  ['Dishes', DISHES],
]

/** Goods in the bar at the top: the basics, and others once there are any. */
export const inBar = (state: BaseState): Good[] =>
  GOODS.filter((g) => !DISHES.includes(g as Dish) && (BASICS.includes(g) || state.stock[g] > 0))

export function stockBar(state: BaseState, open: boolean): string {
  const cap = storageCap(state)
  return inBar(state).map((g) => `<span class="pill ${state.stock[g] >= cap ? 'full' : ''}" data-good="${g}">${pic(g, '', GOOD_NAMES[g])}<b>${state.stock[g]}</b></span>`).join('') +
    `<span class="pill all">${sign(open ? 'close' : 'list')}<b>${open ? 'Close' : 'All goods'}</b><kbd>G</kbd></span>`
}

/** Everything there is, with what comes in and goes out per minute. */
export function ledger(state: BaseState, rates: Rates): string {
  const cap = storageCap(state)
  const row = (good: Good): string => {
    const have = state.stock[good]
    const rate = rates.of(state.place, good)
    const full = have >= cap
    const flow = rate === null ? '<i>measuring</i>'
      : `${rate.made ? `<b class="in">+${rate.made}</b>` : ''}${rate.used ? `<b class="out">−${rate.used}</b>` : ''}${rate.made || rate.used ? '' : full ? '<i>full</i>' : '<i>0</i>'}`
    return `<li class="${have || rate?.made ? '' : 'none'} ${full ? 'full' : ''}">${pic(good)}<span>${GOOD_NAMES[good]}</span><b>${have}</b><em>${flow}</em><u><s style="width:${Math.min(100, (have / Math.max(1, cap)) * 100).toFixed(0)}%"></s></u></li>`
  }
  const food = foodPerMinute(state)
  return `<p class="sum"><span>Room for <b>${cap}</b> of each</span><span>per minute</span></p>` +
    GROUPS.map(([name, goods]) => `<h4>${name}</h4><ul>${goods.map(row).join('')}</ul>`).join('') +
    (food ? `<p class="sum">Your animals eat about ${Math.ceil(food)} food a minute.</p>` : '')
}
