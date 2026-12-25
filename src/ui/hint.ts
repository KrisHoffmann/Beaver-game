import { BALANCE } from '../sim/balance'
import { canPay, damCost, otterHere, type BaseState } from '../sim/base'
import { countOf, upgradeCost } from '../sim/build'
import { BUILDINGS, type BuildingKind } from '../sim/catalog'
import { hasKitchen } from '../sim/kitchen'
import { foxesKnow } from '../sim/raid'
import { missing } from '../sim/status'
import type { Mode } from '../game/mode'
import { DECOR_WORDS } from './words'

export interface Hint {
  who: 'beaver-helper-1-1' | 'otter'
  text: string
}

/** One line of guidance for whatever the player can best do next. */
export function hintFor(state: BaseState, mode: Mode): Hint {
  const beaver = (text: string): Hint => ({ who: 'beaver-helper-1-1', text })
  const otter = (text: string): Hint => ({ who: 'otter', text })
  switch (mode.kind) {
    case 'dig': return beaver('Drag from one building to the next. Use two fingers to look around.')
    case 'clear': return beaver('Drag over canals and decoration to clear them. Tap a tree to remove it for good.')
    case 'place': return beaver('Drag it to a good spot. Machines need green, watered land.')
    case 'decor': return beaver(`${DECOR_WORDS[mode.decor].name}: tap or drag. ${DECOR_WORDS[mode.decor].about}`)
  }
  if (state.raid) {
    const { foxes, waiting } = state.raid
    if (foxes.some((f) => f.phase === 'steal')) return beaver('They’re in the barn!')
    return beaver(foxes.length || !waiting ? 'Foxes! Stop them before they reach the barn.' : 'Shh… something moves in the forest.')
  }
  if (state.leaks.length > 0) return beaver('A leak in the dam! Helpers and builders fix it.')
  const has = (kind: BuildingKind) => countOf(state, kind) > 0
  const lacks = (kind: BuildingKind, side: 'in' | 'out') => state.buildings.some((b) => b.kind === kind && missing(state, b) === side)
  const affordable = (kind: BuildingKind) => canPay(state, BUILDINGS[kind].costs[0]!)
  const later = (kind: BuildingKind, ready: string, wait: string) => beaver(affordable(kind) ? ready : wait)

  if (!has('sawmill')) return later('sawmill', 'We need planks! Tap Build and place a sawmill.', 'I’m chopping wood for a sawmill.')
  if (!has('nursery')) return later('nursery', 'Place a tree nursery near the sawmill. It grows logs for us.', 'A few more logs and we can plant a tree nursery.')
  if (state.buildings.some((b) => b.site && b.level === 0)) return beaver('Hammer time! We’re building.')
  if (lacks('sawmill', 'in')) return beaver('Tap Canal, then drag from the nursery to the sawmill.')
  if (lacks('sawmill', 'out')) return beaver('Now dig a canal from the sawmill to the barn.')
  const lodge = state.buildings.find((b) => b.kind === 'lodge')!
  const family = upgradeCost(lodge)
  if (lodge.level === 1 && !lodge.site) return beaver(family && canPay(state, family) ? 'Tap our lodge and upgrade it. A baby is on the way!' : 'With 20 stone and 3 planks we can improve our lodge.')
  const cost = damCost(state)
  if (cost && canPay(state, cost)) return beaver('We have enough to raise the dam!')
  if (foxesKnow(state) && state.nights === 0) {
    if (!has('tower') && !state.beavers.some((b) => b.job === 'guard')) return beaver('I saw fox tracks! Build a watchtower near the barn.')
    return beaver('Ready for the foxes? Tap the moon to let night fall.')
  }
  if (state.damLevel === 1) return beaver('Save planks and stone for the dam. A miner cuts stone faster.')

  const { kitchen, stock, hearts } = state
  if (kitchen.ready) return beaver('Something smells good! Tap the kitchen.')
  if (otterHere(state) && hearts.otter === 0) {
    if (stock.pie > 0) return otter('Is that a fish pie? For me? Tap me!')
    if (kitchen.cooking === 'pie') return otter('Mmm, I can smell it from here…')
    if (lacks('holt', 'out')) return otter('I caught fish! Dig a canal from my holt to the barn.')
    if (!has('berries')) return otter('Berries go great with fish. Could you plant a berry garden?')
    if (lacks('berries', 'out')) return otter('Join the berry garden to any canal to the barn.')
    if (!hasKitchen(state)) return otter('Could you build a kitchen? I dream of fish pie.')
    if (canPay(state, BALANCE.recipes.pie.needs)) return otter('Fish and berries, all there! Tap the kitchen.')
    return otter('A fish pie needs 3 fish and 3 berries.')
  }
  if (stock.jam > 0 && hearts.village < BALANCE.maxHearts) return beaver('Berry jam! Share it with the village: tap Beavers.')
  if (countOf(state, 'lodge') === 1) return beaver('There is room for a second lodge now.')
  if (family && canPay(state, family) && !lodge.site) return beaver('Our lodge can grow again!')
  return beaver(cost ? 'Lovely work. Keep the goods floating!' : 'What a valley! Make it as pretty as you like.')
}
