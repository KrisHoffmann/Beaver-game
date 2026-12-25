import type { BaseState } from '../sim/base'
import { BARRIERS } from '../sim/catalog'
import { missing } from '../sim/status'
import { button, card, title } from './bits'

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

/** The whole tutorial as a list. What the village already has is ticked off, so it can be restarted at any time. */
export function lessonsFor(state: BaseState): Lesson[] {
  const mill = state.buildings.find((b) => b.kind === 'sawmill' && b.level > 0)
  const lack = mill && missing(state, mill)
  const has = (kind: string, level = 1) => state.buildings.some((b) => b.kind === kind && b.level >= level)
  return [
    { pic: 'sawmill1', name: 'Build a sawmill', why: 'It cuts logs into planks. You need planks for almost everything.', done: has('sawmill'), act: 'open:build', label: 'Build' },
    { pic: 'nursery1', name: 'Plant a nursery', why: 'It keeps growing logs, also while you are away.', done: has('nursery'), act: 'open:build', label: 'Build' },
    { pic: 'dig', name: 'Dig two canals', why: 'From nursery to sawmill, and from sawmill to barn. Goods float there by themselves.', done: Boolean(mill) && !lack, act: 'mode:dig', label: 'Dig' },
    { pic: 'lodge2', name: 'Upgrade a lodge', why: 'The family grows, and more animals get more done. Tap a lodge to upgrade it.', done: has('lodge', 2), act: 'close', label: 'Show me' },
    { pic: 'tower1', name: 'Keep watch', why: 'Foxes want the goods in your barn. A watchtower near the barn or a guard chases them off.', done: hasWatch(state), act: 'open:build', label: 'Build' },
    { pic: 'wall', name: 'Build walls', why: 'Foxes must bite through walls or walk around them, right past your watchtower. Scroll down under Build for fences, walls and gates. Your animals can walk through gates.', done: hasWalls(state), act: 'open:build', label: 'Build' },
    { pic: 'raider-valley-0', name: 'Survive a night', why: 'You choose when: tap Night. Winning earns goods, and a higher dam needs nights survived. If you lose, your village stays.', done: state.nights > 0, act: 'open:night', label: 'Night' },
    { pic: 'dam', name: 'Raise the dam', why: 'More green land, more buildings, and somebody new to meet.', done: state.damLevel > 1, act: 'open:dam', label: 'Dam' },
  ]
}

export function lessons(state: BaseState): string {
  const all = lessonsFor(state)
  const next = all.findIndex((l) => !l.done)
  const left = all.filter((l) => !l.done).length
  const row = (l: Lesson, i: number) => card(l.pic, `${i + 1}. ${l.name}`, l.why, l.done ? '<b class="done">Done</b>' : i === next ? button(l.act, l.label) : '')
  return title('Tutorial', left ? `${all.length - left} of ${all.length} done. Your village stays as it is.` : 'You know it all! Your village has everything it needs to grow.') +
    all.map(row).join('') + `<div class="row">${button('close', 'Back to the village', true, 'plain')}</div>`
}
