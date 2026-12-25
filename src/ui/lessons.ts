import { BALANCE } from '../sim/balance'
import type { BaseState } from '../sim/base'
import { BARRIERS } from '../sim/catalog'
import { isHungry } from '../sim/hunger'
import { LANDS } from '../sim/lands'
import { missing } from '../sim/status'
import { button, card, title } from './bits'
import { PLACE_WORDS } from './words'

/** Pieces of wall that count as a first defence. */
const FIRST_WALL = 4
export const hasWalls = (state: BaseState): boolean => state.decor.filter((d) => d && BARRIERS[d]).length >= FIRST_WALL
export const hasWatch = (state: BaseState): boolean =>
  state.buildings.some((b) => b.kind === 'tower' && b.level > 0) || state.beavers.some((b) => b.job === 'guard')

interface Lesson {
  pic: string
  name: string
  why: string
  done: boolean
  /** Button that takes the player there. */
  act: string
  label: string
}

/** How far the cave has been dug out, in tiles. */
export const dugOut = (state: BaseState): number => {
  const open = (rock: readonly number[]) => rock.filter((r) => r === 0).length
  return open(state.rock) - open(LANDS[state.place].rock)
}

/** The same for an outpost: connect it, find the goods and defend it. */
function outpostLessons(state: BaseState): Lesson[] {
  const cave = state.place === 'cave'
  const has = (kind: string) => state.buildings.some((b) => b.kind === kind && b.level > 0)
  const { raiders } = PLACE_WORDS[state.place]
  const connection = `open:link:${state.place}`
  return [
    { pic: 'portal-tunnel', name: 'Connect it to the valley', why: 'Without a tunnel everything you find stays here. The valley pays for it. Later you can widen it, so more goods fit through.', done: state.link !== null, act: connection, label: 'Connect' },
    { pic: 'plank', name: 'Send planks here', why: 'Under World, tap “choose goods”. Tap a good to switch: to the valley, to the outpost, or stays. Send planks here to build with.', done: Object.values(state.flow).includes('out'), act: connection, label: 'Choose' },
    ...(cave ? [{ pic: 'beaver-miner-1-1', name: 'Dig to the ore', why: 'The coloured dots on the small map are ore. Tap Mine and drag a way through the rock, starting at the open floor. Deeper down you find gold and crystal.', done: dugOut(state) >= 5, act: 'mode:mine', label: 'Mine' }] : []),
    { pic: cave ? 'mole-miner-1-1' : 'beaver-miner-1-1', name: 'Train miners', why: 'Under Village, make some animals miners. Iron is hard, gold harder and crystal the hardest: miners with a higher rank cut them much faster.', done: state.beavers.some((b) => b.job === 'miner'), act: 'open:village', label: 'Village' },
    cave
      ? { pic: 'burrow1', name: 'Build a mole burrow', why: 'Moles are born miners, half as fast again as beavers.', done: has('burrow'), act: 'open:build', label: 'Build' }
      : { pic: 'stable1', name: 'Build a yak stable', why: 'Yaks carry more and find herbs quickly. In a den live polar bears, the best guards.', done: has('stable'), act: 'open:build', label: 'Build' },
    { pic: 'tower1', name: 'Keep watch', why: `${raiders} come by themselves, about once an hour of play. Build a watchtower near the barn or train a guard before that.`, done: hasWatch(state), act: 'open:build', label: 'Build' },
    { pic: 'wall', name: 'Build walls', why: `Walls and fences hold ${raiders.toLowerCase()} up while your tower throws.${cave ? ' In a narrow tunnel a short wall is enough.' : ''}`, done: hasWalls(state), act: 'open:build', label: 'Build' },
    { pic: PLACE_WORDS[state.place].raider, name: 'Win a night', why: `Call them early with Night for a bigger reward. Careful: lose ${BALANCE.outpost.hold} nights in a row and this outpost falls.`, done: state.nights > 0, act: 'open:night', label: 'Night' },
  ]
}

/** The whole tutorial as a list. What the village already has is ticked off, so it can be restarted at any time. */
export function lessonsFor(state: BaseState): Lesson[] {
  if (state.place !== 'valley') return outpostLessons(state)
  const mill = state.buildings.find((b) => b.kind === 'sawmill' && b.level > 0)
  const lack = mill && missing(state, mill)
  const has = (kind: string, level = 1) => state.buildings.some((b) => b.kind === kind && b.level >= level)
  return [
    { pic: 'sawmill1', name: 'Build a sawmill', why: 'It cuts logs into planks. You need planks for almost everything.', done: has('sawmill'), act: 'open:build', label: 'Build' },
    { pic: 'nursery1', name: 'Plant a nursery', why: 'It keeps growing logs, also while you are away.', done: has('nursery'), act: 'open:build', label: 'Build' },
    { pic: 'dig', name: 'Dig two canals', why: 'From nursery to sawmill, and from sawmill to barn. Goods float there by themselves.', done: Boolean(mill) && !lack, act: 'mode:dig', label: 'Dig' },
    { pic: 'lodge2', name: 'Upgrade a lodge', why: 'The family grows, and more animals get more done. Tap a lodge to upgrade it.', done: has('lodge', 2), act: 'close', label: 'Show me' },
    { pic: 'tower1', name: 'Keep watch', why: 'Foxes want the goods in your barn. A watchtower near the barn or a guard chases them off.', done: hasWatch(state), act: 'open:build', label: 'Build' },
    { pic: 'wall', name: 'Build walls', why: 'Raiders must bite through walls or walk around them, right past your watchtower. Foxes want the barn, but later boars come for your farms and badgers for your towers. Scroll down under Build for fences, walls and gates. Your animals can walk through gates.', done: hasWalls(state), act: 'open:build', label: 'Build' },
    { pic: 'raider-valley-0', name: 'Survive a night', why: 'You choose when: tap Night. Winning earns goods, and a higher dam needs nights survived. What raiders break, you can repair.', done: state.nights > 0, act: 'open:night', label: 'Night' },
    { pic: 'dam', name: 'Raise the dam', why: 'More green land, more buildings, and somebody new to meet.', done: state.damLevel > 1, act: 'open:dam', label: 'Dam' },
  ]
}

/** What comes after the first steps, per dam level. */
function chapters(state: BaseState, cave: boolean): { level: number; name: string; lessons: Lesson[] }[] {
  const count = (kind: string, level = 1) => state.buildings.filter((b) => b.kind === kind && b.level >= level).length
  const guards = state.beavers.filter((b) => b.job === 'guard').length
  const decor = (...kinds: string[]) => state.decor.some((d) => d && kinds.includes(d))
  const ships = state.buildings.some((b) => b.kind === 'dock' && b.ships)
  const made = (kind: 'workshop' | 'smithy' | 'wheelwright') => state.buildings.some((b) => b.kind === kind && b.level > 0 && !missing(state, b))
  const more = (pic: string, name: string, why: string, done: boolean, act = 'open:build', label = 'Build'): Lesson => ({ pic, name, why, done, act, label })
  return [
    { level: 2, name: 'Friends and food', lessons: [
      more('berries1', 'Plant a berry garden', 'Berries are for jam and pie, and later your animals eat them too. Dig a canal to the barn.', count('berries') > 0),
      more('kitchen1', 'Build a kitchen', 'It cooks fish pie for Olive and jam for the village. “Keep cooking this” goes on by itself.', count('kitchen') > 0),
      more('pie', 'Share a dish', `Tap Olive or Village to share. Every heart helps, and every next heart asks for more dishes: ${BALANCE.heartCosts.join(', ')}. Five make a feast, until you beat a chief.`, state.hearts.otter + state.hearts.village > 0 || state.nights >= BALANCE.raid.chiefEvery, 'open:village', 'Village'),
      more('boat', 'Trade with the boat', 'Traders ask for goods and pay with ore. Press Trade to see what they want.', state.market.done > 0, 'open:market', 'Trade'),
      more('guild1', 'Build a guild hall', 'Teach whole groups of animals to work or fight better, in every place.', count('guild') > 0),
      more('portal-tunnel', 'Settle in the cave', 'The next dam needs iron, and that is only found in the cave.', cave, 'open:world', 'World'),
    ] },
    { level: 3, name: 'A village that must eat', lessons: [
      more('berry', 'Keep everybody fed', 'Animals now eat fish, berries and clams from the barn. Hungry animals work slower. “All goods” at the top shows whether enough comes in.', state.stock.berry + state.stock.fish + state.stock.clam >= 40 && !state.beavers.some(isHungry)),
      more('tower2', 'Watch every side', 'Raiders come from several sides, and boars and badgers go for farms and towers. Tap a tower to see how far it throws. Three watchtowers of level 2 make a good start.', count('tower', 2) >= 3),
      more('hive1', 'Set the bees on them', 'A beehive slows raiders that come near. Put it where your watchtowers reach: the circles show how far.', count('hive') > 0),
      more('ironwall', 'Make a wall stronger', 'Tap a wall to upgrade it, one piece or the whole line. Rams knock down weak walls.', decor('ironwall', 'crystalwall', 'irongate'), 'close', 'Show me'),
    ] },
    { level: 4, name: 'The first production line', lessons: [
      more('workshop1', 'Make crates', 'A workshop turns three planks into a crate. Bring planks with a canal, and dig another one to the barn.', made('workshop')),
      more('splitter', 'Split a canal', 'Dig a new canal out of a running one. Goods then take turns, or tap the splitter and send one kind to the side.', state.canals.some((c) => c?.fork), 'mode:dig', 'Dig'),
      more('dock1', 'Ship with a loading dock', 'It takes goods out of the barn and sets them afloat. Tap it and choose what it ships.', ships),
    ] },
    { level: 5, name: 'Two goods at once', lessons: [
      more('smithy1', 'Forge tools', 'The smithy needs iron and logs together. Use two docks, on two canals or mixed on one.', made('smithy')),
      more('catapult1', 'Build a catapult', 'It reaches much further than a watchtower and hits a whole group at once.', count('catapult') > 0),
      more('beaver-guard-1-1', 'Keep watch by day', 'Thieves now come by daylight too, without warning. Keep at least two guards on the job, also while the others work.', guards >= 2, 'open:village', 'Village'),
    ] },
    { level: 6, name: 'The long line', lessons: [
      more('wheelwright1', 'Build wheels', 'Crates and tools together become wheels. The highest dam levels ask for many, so build more than one line.', made('wheelwright')),
    ] },
  ]
}

export function lessons(state: BaseState, cave: boolean): string {
  const first = lessonsFor(state)
  const all = state.place === 'valley' ? [{ level: 1, name: 'First steps', lessons: first }, ...chapters(state, cave)] : [{ level: 1, name: '', lessons: first }]
  const open = all.filter((c) => c.level <= state.damLevel || state.place !== 'valley')
  const known = open.flatMap((c) => c.lessons)
  const next = known.find((l) => !l.done)
  const left = known.filter((l) => !l.done).length
  const row = (l: Lesson, i: number) => card(l.pic, `${i + 1}. ${l.name}`, l.why, l.done ? '<b class="done">Done</b>' : l === next ? button(l.act, l.label) : '')
  // Finished chapters go to the bottom, so nobody has to scroll past what they know.
  const parts = [...open].sort((a, b) => Number(a.lessons.every((l) => l.done)) - Number(b.lessons.every((l) => l.done)))
  const later = all.find((c) => !open.includes(c))
  return title(state.place === 'valley' ? 'Tutorial' : PLACE_WORDS[state.place].name, left ? `${known.length - left} of ${known.length} done. Your village stays as it is.` : 'You know it all! Your village has everything it needs to grow.') +
    parts.map((c) => (c.name ? `<h3 class="part">${c.level > 1 ? `Dam level ${c.level}: ${c.name.toLowerCase()}` : c.name}</h3>` : '') + c.lessons.map(row).join('')).join('') +
    (later ? `<p class="wish">Next, at dam level ${later.level}: ${later.name.toLowerCase()}.</p>` : '') +
    `<div class="row">${button('close', 'Back to the village', true, 'plain')}</div>`
}
