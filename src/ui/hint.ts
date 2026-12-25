import { BALANCE } from '../sim/balance'
import { canPay, canRaiseDam, damCost, otterHere, storageCap, type BaseState } from '../sim/base'
import { broken, countOf, limitOf, placeCost, upgradeCost } from '../sim/build'
import type { BuildingKind } from '../sim/catalog'
import { isHungry } from '../sim/hunger'
import { hasKitchen, heartCost } from '../sim/kitchen'
import { LANDS } from '../sim/lands'
import { COLS, DIRS, neighbour, sameTile, tileAt, tileIndex } from '../sim/map'
import { foxesKnow } from '../sim/raid'
import { FINDS, all, foundCost, here, type Outpost, type Realm } from '../sim/realm'
import { hasSeasons, seasonOf, secondsLeft } from '../sim/season'
import { lastStand } from '../sim/refuge'
import { RECIPES, missing } from '../sim/status'
import type { Mode } from '../game/mode'
import { esc } from './bits'
import { byTouch } from './guide'
import type { Social } from './colony'
import { dugOut, hasWalls } from './lessons'
import { SEASON_WORDS } from './trade'
import { BUILDING_WORDS, DECOR_WORDS, GOOD_NAMES, PLACE_WORDS } from './words'

export interface Hint {
  who: 'beaver-helper-1-1' | 'otter' | 'walrus'
  text: string
  /** Number of the first step this belongs to. */
  step?: number
  /** Buttons that light up. */
  press?: string[]
  /** Signs above buildings, by id. */
  marks?: Record<number, string>
}
/** The first steps of a new village. After these the player knows the game. */
export const STEPS = 9

/** One line of guidance for whatever the player can best do next. */
export function hintFor(realm: Realm, mode: Mode, { visiting, online }: Social): Hint {
  const state = here(realm)
  const beaver = (text: string): Hint => ({ who: 'beaver-helper-1-1', text })
  const otter = (text: string): Hint => ({ who: 'otter', text })
  if (visiting?.raid) return beaver('Go, go, go! Your guards are on their way to the barn. The village defends itself.')
  if (visiting) return beaver(`Welcome to ${esc(visiting.name)}’s ${PLACE_WORDS[state.place].name.toLowerCase()}! Have a look around.`)
  switch (mode.kind) {
    case 'dig': return digging(state) ?? beaver(`Drag from one building to the next. ${byTouch() ? 'Use two fingers to look around.' : 'Use the arrow keys or the right mouse button to look around.'}`)
    case 'clear': return beaver('Drag over canals and decoration to clear them. Tap a tree to remove it for good.')
    case 'mine': return beaver(cutOff(state) ? 'We can’t reach that rock yet. Mark a way there from the open floor.' : 'Drag over rock to mark it, starting at the open floor. Miners and helpers dig it away.')
    case 'place': return beaver(`${byTouch() ? 'Drag it to a good spot.' : 'Click to build. R turns it, and Shift lets you build more.'} Machines need green, watered land.`)
    case 'decor': return beaver(`${DECOR_WORDS[mode.decor].name}: tap or drag. ${DECOR_WORDS[mode.decor].about}`)
  }
  const raiders = PLACE_WORDS[state.place].raiders
  if (state.raid?.day) return beaver('Thieves in broad daylight! Guards and watchtowers must stop them while we work.')
  if (state.raid) {
    const { foxes, waiting } = state.raid
    if (foxes.some((f) => f.phase === 'steal')) return beaver('They’re in the barn!')
    return beaver(foxes.length || !waiting ? `${raiders}! Stop them before they reach the barn.` : 'Shh… something moves in the dark.')
  }
  const attacked = all(realm).find((p) => p.raid)
  if (attacked) return beaver(`${PLACE_WORDS[attacked.place].raiders} attack the ${PLACE_WORDS[attacked.place].name.toLowerCase()}! Tap World to help.`)
  const threatened = all(realm).find((p) => p.threat !== null && p.threat <= BALANCE.outpost.warnSeconds)
  if (threatened) return beaver(`${PLACE_WORDS[threatened.place].raiders} reach the ${PLACE_WORDS[threatened.place].name.toLowerCase()} in ${Math.ceil(threatened.threat! / 60)} min. Is everything ready?`)
  const last = all(realm).find(lastStand)
  if (last) return beaver(`The ${PLACE_WORDS[last.place].name.toLowerCase()} is about to fall! Tap World and choose who we save.`)
  if (online.parcels.length) return beaver('A parcel from a friend! Tap Colony to open it.')
  if (online.raids.length) return beaver('Friends came to raid while we were away! Tap Raided! to see how it went.')
  if (state.shared.offer) return beaver('We earned a charm! Tap Charm and choose a card.')
  // One leak is everyday work. Do not let it hide better advice.
  if (state.leaks.length > 1) return beaver('The dam leaks in more than one place! Helpers and builders fix it.')
  const has = (kind: BuildingKind) => countOf(state, kind) > 0
  const lacks = (kind: BuildingKind, side: 'in' | 'out') => state.buildings.some((b) => b.kind === kind && missing(state, b) === side)
  const affordable = (kind: BuildingKind) => canPay(state, placeCost(state, kind))
  const later = (kind: BuildingKind, ready: string, wait: string) => beaver(affordable(kind) ? ready : wait)

  const wreck = broken(state)[0]
  if (wreck) return { ...beaver(`Our ${BUILDING_WORDS[wreck.kind].name.toLowerCase()} is broken! Tap it to repair it.`), press: [`repair:${wreck.id}`, 'repair:all'], marks: { [wreck.id]: 'Repair me' } }
  if (state.place !== 'valley') return outpostHint(state, beaver)
  if (state.rubble.length) return { ...beaver('Raiders broke our walls! Press Walls to put them back.'), press: ['rebuild'] }
  if (state.buildings.some((b) => b.site?.repair)) return beaver('Helpers and builders are repairing the damage.')
  const first = (step: number, hint: Hint, press: string[] = [], marks: Record<number, string> = {}): Hint => ({ ...hint, step, press, marks })
  const place = (kind: BuildingKind) => (affordable(kind) ? ['open:build', `place:${kind}`] : [])
  if (!has('sawmill')) return first(1, later('sawmill', 'We need planks! Tap Build and place a sawmill.', 'I’m chopping wood for a sawmill. Just give me a moment.'), place('sawmill'))
  if (!has('nursery')) return first(2, later('nursery', 'Now a tree nursery near the sawmill. It grows logs for us.', 'A few more logs and we can plant a tree nursery.'), place('nursery'))
  if (state.buildings.some((b) => b.site && b.level === 0)) return beaver('Hammer time! We’re building.')
  if (lacks('sawmill', 'in')) return first(3, beaver('Logs can float! Tap Canal, then drag from the nursery to the sawmill.'), ['mode:dig'])
  if (lacks('sawmill', 'out')) return first(4, beaver('Now a canal from the sawmill to the barn, for the planks. Tap Canal.'), ['mode:dig'])
  const lodge = state.buildings.find((b) => b.kind === 'lodge')!
  const family = upgradeCost(lodge)
  if (lodge.level === 1 && !lodge.site) {
    const ready = Boolean(family && canPay(state, family))
    return first(5, beaver(ready ? 'Tap our lodge and upgrade it. A baby is on the way!' : 'The canals work! With 20 stone and 3 planks we can improve our lodge. I’m cutting stone.'), ready ? [`upgrade:${lodge.id}`] : [], ready ? { [lodge.id]: 'Tap me' } : {})
  }
  const cost = damCost(state)
  if (foxesKnow(state) && state.nights === 0) {
    if (!has('tower') && !state.beavers.some((b) => b.job === 'guard')) return first(6, beaver(affordable('tower') ? 'I saw fox tracks! Build a watchtower near the barn.' : 'I saw fox tracks! We need goods for a watchtower.'), place('tower'))
    if (!hasWalls(state)) return first(7, beaver('Foxes run straight for the barn. Slow them down with fences or walls: tap Build and scroll down.'), ['open:build', 'decor:fence', 'decor:wall'])
    return first(8, beaver('Ready for the foxes? Tap Night when you are. If we lose, we just repair and try again.'), ['open:night'])
  }
  if (canRaiseDam(state)) return { ...beaver('We have enough to raise the dam!'), press: ['open:dam', 'dam'], ...(state.damLevel === 1 ? { step: 9 } : {}) }
  if (cost && canPay(state, cost)) return { ...beaver('We have enough for the dam, but first we must survive another night. Tap Night when you are ready.'), press: ['open:night'] }
  if (state.damLevel === 1) return first(9, beaver('Save planks and stone for the dam. A miner cuts stone faster: tap Village.'))

  const deal = state.market.orders.find((o) => canPay(state, o.wants))
  if (deal) return { ...beaver('The traders ask for goods that we have! Tap Trade.'), press: ['open:market', `order:${deal.id}`] }
  if (hasSeasons(state)) {
    const now = seasonOf(state)
    const left = secondsLeft(state)
    if (now === 'autumn' && left < 300) return beaver(`Winter comes in ${Math.ceil(left / 60)} min. Fill the barn with food and logs!`)
    if (BALANCE.season.seconds - left < 45) return beaver(`${SEASON_WORDS[now].name} is here! ${SEASON_WORDS[now].about}`)
  }
  const full = fullBarn(state)
  if (full) return full
  const { kitchen, stock, hearts } = state
  if (state.beavers.filter(isHungry).length > 2) return beaver('We’re hungry, and that makes us slow! We eat fish, berries and clams. Plant berry gardens and bring it all to the barn.')
  if (kitchen.ready) return beaver('Something smells good! Tap the kitchen.')
  if (otterHere(state) && hearts.otter === 0) {
    if (stock.pie > 0) return otter('Is that a fish pie? For me? Tap me!')
    if (kitchen.cooking === 'pie') return otter('Mmm, I can smell it from here…')
    if (lacks('holt', 'out')) return otter('I caught fish! Dig a canal from my holt to the barn.')
    if (!has('berries')) return otter('Berries go great with fish. Could you plant a berry garden?')
    if (lacks('berries', 'out')) return otter('Join the berry garden to any canal to the barn.')
    if (!hasKitchen(state)) return otter('Could you build a kitchen? I dream of fish pie.')
    if (canPay(state, BALANCE.recipes.pie.needs)) return otter('Fish and berries, all there! Tap the kitchen.')
    return otter(`A fish pie needs ${BALANCE.recipes.pie.needs.fish} fish and ${BALANCE.recipes.pie.needs.berry} berries.`)
  }
  if (!realm.places.cave && canPay(state, foundCost('cave'))) return beaver('I found a cave! Tap World to start an outpost there.')
  if (hearts.walrus < BALANCE.maxHearts && canPay(state, heartCost(state, 'walrus'))) return beaver('Clam stew! Visit Wally in the snow and share it.')
  const rare = (['iron', 'gold', 'crystal'] as const).find((g) => (cost?.[g] ?? 0) > stock[g])
  if (rare && realm.places.cave) return { ...beaver(`The next dam level needs ${cost![rare]} ${rare}, and we have ${stock[rare]}. Send it home from the cave: tap World.`), press: ['open:world', 'go:cave', 'open:link:cave'] }
  const made = (['workshop', 'smithy', 'wheelwright'] as const).find((kind) => !has(kind) && limitOf(state, kind) > 0)
  if (made) return { ...later(made, `The next dam needs ${GOOD_NAMES[RECIPES[made].makes[0]!].toLowerCase()}. Build a ${BUILDING_WORDS[made].name.toLowerCase()}, and a loading dock to bring it goods from the barn.`, `Save up for a ${BUILDING_WORDS[made].name.toLowerCase()}: the next dam needs what it makes.`), press: ['open:build', `place:${made}`] }
  if (!has('guild')) return later('guild', 'We could build a guild hall and train whole guilds.', 'A guild hall would teach whole guilds at once. It needs planks and stone.')
  if (realm.places.cave?.link && !realm.places.snow && canPay(state, foundCost('snow'))) return beaver('Ready for the snow? Yaks and polar bears live there. Tap World.')
  if (hearts.village < BALANCE.maxHearts && canPay(state, heartCost(state, 'village'))) return beaver('Berry jam! Share it with the village: tap Village.')
  if (countOf(state, 'lodge') === 1) return beaver('There is room for a second lodge now.')
  if (family && canPay(state, family) && !lodge.site) return beaver('Our lodge can grow again!')
  return beaver(cost ? 'Lovely work. Keep the goods floating!' : 'What a valley! Make it as pretty as you like.')
}

/** Goods that no longer fit are lost, so more room comes first. */
function fullBarn(state: BaseState): Hint | null {
  const cap = storageCap(state)
  if ((['log', 'plank', 'stone'] as const).filter((g) => state.stock[g] >= cap).length < 2) return null
  const barn = state.buildings.filter((b) => b.kind === 'barn' && !b.site).find((b) => canPay(state, upgradeCost(b) ?? { log: Infinity }))
  const say = (text: string, press: string[], marks = {}): Hint => ({ who: 'beaver-helper-1-1', text, press, marks })
  if (countOf(state, 'barn') < limitOf(state, 'barn')) return say('Our barn is full, so new goods are lost! There is room for another barn: tap Build.', ['open:build', 'place:barn'])
  return barn ? say('Our barn is full, so new goods are lost! Upgrade it.', [`upgrade:${barn.id}`], { [barn.id]: 'Tap me' }) : null
}

/** While digging the first canals: exactly from where to where. */
function digging(state: BaseState): Hint | null {
  const find = (kind: BuildingKind) => state.buildings.find((b) => b.kind === kind && b.level > 0)
  const [mill, nursery, barn] = [find('sawmill'), find('nursery'), find('barn')]
  if (state.place !== 'valley' || state.damLevel > 1 || !mill || !nursery || !barn) return null
  const lack = missing(state, mill)
  if (lack === 'in') return { who: 'beaver-helper-1-1', step: 3, text: 'Press on the nursery and drag to the sawmill. Let go there.', marks: { [nursery.id]: 'Start here', [mill.id]: 'To here' } }
  if (lack === 'out') return { who: 'beaver-helper-1-1', step: 4, text: 'Press on the sawmill and drag to the barn. Let go there.', marks: { [mill.id]: 'Start here', [barn.id]: 'To here' } }
  if (state.buildings.some((b) => b.kind === 'lodge' && b.level > 1)) return null
  return { who: 'beaver-helper-1-1', text: 'It flows! Tap Done and watch the goods float.', press: ['mode:look'] }
}

/** Marked rock that nobody can walk up to. */
const cutOff = (state: BaseState): boolean =>
  state.rock.includes(2) && !state.rock.some((r, i) => r === 2 && DIRS.some((d) => {
    const next = neighbour(tileAt(i), d)
    return state.rock[tileIndex(next)] === 0 && next.x >= 0 && next.x < COLS && !LANDS[state.place].deposits.some((o) => sameTile(o, next))
  }))

function outpostHint(state: BaseState, say: (text: string) => Hint): Hint {
  const guarded = state.beavers.some((b) => b.job === 'guard') || countOf(state, 'tower') > 0
  if (!state.link) return { ...say('Everything we find stays here! Tap World and connect us to the valley.'), press: ['open:world', `open:link:${state.place}`, `tunnel:${state.place}`] }
  const stuck = FINDS[state.place as Outpost].find((g) => state.stock[g] > 0 && state.flow[g] !== 'home')
  if (stuck) return { ...say(`Our ${stuck} stays here, but the valley needs it! Tap World, choose goods, and send it to the valley.`), press: ['open:world', `open:link:${state.place}`, `flow:${state.place}:${stuck}`] }
  if (state.place === 'cave' && !state.rock.includes(2) && dugOut(state) < 5) return { ...say('Tap Mine and drag a tunnel to the ore you see in the rock.'), press: ['mode:mine'] }
  if (!guarded) return say(`${PLACE_WORDS[state.place].raiders} will come. Build a watchtower or train a guard.`)
  if (state.place === 'snow' && state.buildings.some((b) => missing(state, b) === 'out')) return { who: 'walrus', text: 'I dive for clams! Dig a canal from my rock to the barn.' }
  if (state.place === 'cave' && !countOf(state, 'burrow')) return say('Moles love it here. Build a burrow for them.')
  if (state.place === 'snow' && !countOf(state, 'stable')) return say('Yaks would live here if they had a stable.')
  if (state.place === 'snow' && !countOf(state, 'den')) return say('A den would bring polar bears. Nobody guards better.')
  return say(state.stock.plank < 10 ? 'Send us planks through the tunnel: tap World, then choose goods.' : 'All is well here. Keep the ore moving!')
}
