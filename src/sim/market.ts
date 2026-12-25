import { BALANCE } from './balance'
import { canPay, pay, storageCap, type BaseState } from './base'
import { drawCards } from './charms'
import { GOODS, type Amounts, type Good } from './goods'
import { random } from './random'

/** What a trader asks for, and what they pay. */
export interface Order {
  id: number
  wants: Amounts
  gives: Amounts
}
export interface Market {
  orders: Order[]
  /** Orders filled so far. Every few of them earn a charm. */
  done: number
  /** Seconds until the next trader comes along. */
  wait: number
}
const M = BALANCE.market
export const newMarket = (): Market => ({ orders: [], done: 0, wait: 5 })
export const hasMarket = (state: Pick<BaseState, 'place' | 'damLevel'>): boolean => state.place === 'valley' && state.damLevel >= M.fromDamLevel
export const untilCharm = ({ market }: BaseState): number => M.charmEvery - (market.done % M.charmEvery)

/** Traders only ask for what the village can make. */
function canMake(state: BaseState, good: Good): boolean {
  const has = (kind: string) => state.buildings.some((b) => b.kind === kind && b.level > 0)
  switch (good) {
    case 'log': case 'plank': case 'stone': case 'herb': return true
    case 'berry': return has('berries')
    case 'fish': return true
    case 'jam': return has('kitchen') && has('berries')
    case 'pie': return has('kitchen') && has('berries')
    case 'crate': return has('workshop')
    case 'tool': return has('smithy')
    case 'wheel': return has('wheelwright')
    default: return false
  }
}
/** Friendly round numbers. */
const round = (n: number): number => (n >= 100 ? Math.round(n / 10) * 10 : n >= 20 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n)))

function newOrder(draft: BaseState): Order {
  const pick = <T>(from: readonly T[]): T => from[Math.floor(random(draft) * from.length)]!
  const worth = M.worth * draft.damLevel ** M.worthPower * (0.7 + random(draft) * 0.8)
  const pool = GOODS.filter((g) => canMake(draft, g))
  // Made goods are asked for more often: that is what the lines are for.
  const first = pick([...pool, ...pool.filter((g) => ['crate', 'tool', 'wheel', 'jam', 'pie'].includes(g))])
  const second = random(draft) < 0.55 ? pick(pool.filter((g) => g !== first)) : null
  const most = storageCap(draft) * 0.8
  const wants: Amounts = {}
  for (const good of second ? [first, second] : [first]) wants[good] = Math.min(Math.floor(most), round(worth / (second ? 2 : 1) / M.value[good]))
  // Nobody pays full price for what did not fit in the barn.
  const paid = Object.entries(wants).reduce((sum, [g, n]) => sum + n * M.value[g as Good], 0)
  const rare = (['iron', 'gold', 'crystal'] as const).filter((_, i) => draft.damLevel >= M.fromDamLevel + i)
  const reward = pick(rare)
  return { id: draft.nextId++, wants, gives: { [reward]: round((paid * M.pays) / M.value[reward]) } }
}

/** Mutates the draft. */
export function stepMarket(draft: BaseState, seconds: number): void {
  const { market } = draft
  if (!hasMarket(draft) || market.orders.length >= M.orders) return
  market.wait -= seconds
  if (market.wait > 0) return
  market.orders.push(newOrder(draft))
  market.wait = M.seconds
}

export function fillOrder(state: BaseState, id: number): BaseState {
  const order = state.market.orders.find((o) => o.id === id)
  if (!order || !canPay(state, order.wants)) return state
  const paid = pay(state, order.wants)
  const stock = { ...paid.stock }
  for (const good of GOODS) stock[good] += order.gives[good] ?? 0
  const next = { ...paid, stock, market: { ...state.market, orders: state.market.orders.filter((o) => o !== order), done: state.market.done + 1 } }
  if (next.market.done % M.charmEvery || state.shared.offer) return next
  const seed = { seed: next.seed }
  const offer = drawCards(seed, state.nights)
  return { ...next, seed: seed.seed, shared: { ...state.shared, offer, turn: state.shared.turn + 1 } }
}

/** Send a trader away. The next one takes longer. */
export function declineOrder(state: BaseState, id: number): BaseState {
  if (!state.market.orders.some((o) => o.id === id)) return state
  return { ...state, market: { ...state.market, orders: state.market.orders.filter((o) => o.id !== id), wait: Math.max(state.market.wait, M.declineSeconds) } }
}
