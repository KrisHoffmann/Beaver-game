import { BALANCE } from '../sim/balance'
import type { BaseState } from '../sim/base'
import { BARRIERS } from '../sim/catalog'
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

export function lessons(state: BaseState): string {
  const all = lessonsFor(state)
  const next = all.findIndex((l) => !l.done)
  const left = all.filter((l) => !l.done).length
  const row = (l: Lesson, i: number) => card(l.pic, `${i + 1}. ${l.name}`, l.why, l.done ? '<b class="done">Done</b>' : i === next ? button(l.act, l.label) : '')
  return title(state.place === 'valley' ? 'Tutorial' : PLACE_WORDS[state.place].name, left ? `${all.length - left} of ${all.length} done. Your village stays as it is.` : 'You know it all! Your village has everything it needs to grow.') +
    all.map(row).join('') + `<div class="row">${button('close', 'Back to the village', true, 'plain')}</div>`
}
