import { Group, Mesh, Object3D, type BufferGeometry } from 'three'
import { beaverParts, otterModel, type BeaverParts } from '../models/animals'
import { goodModel } from '../models/nature'
import { otterHere, type BaseState } from '../sim/base'
import type { Beaver } from '../sim/beaver'
import type { Good } from '../sim/goods'
import { DAM_ROW, tileIndex } from '../sim/map'
import type { Nature, Window } from './Nature'
import type { Particles } from './Particles'
import { Crowd } from './Crowd'
import { blocks, calm } from './view'
import { sfx } from '../sfx'

const UNIT = 0.052
type PartName = keyof BeaverParts
const PARTS: PartName[] = ['body', 'head', 'tail', 'armLeft', 'armRight', 'legLeft', 'legRight']

const outfits = new Map<string, Record<PartName, { shape: BufferGeometry; joint: [number, number, number] }>>()
function outfit(b: Beaver) {
  const key = `${b.species}${b.grown ? b.job : 'baby'}${b.tier}`
  if (!outfits.has(key)) {
    const parts = beaverParts(b.job, b.tier, b.grown, b.species)
    outfits.set(key, Object.fromEntries(PARTS.map((n) => [n, { shape: parts[n].vox.mesh(UNIT, true), joint: parts[n].joint }])) as never)
  }
  return { key, parts: outfits.get(key)! }
}

const SIZES = { beaver: 1, mole: 0.86, yak: 1.18, bear: 1.3 }

interface Figure {
  /** Never drawn itself: only gives the parts their place. */
  group: Group
  parts: Record<PartName, Object3D>
  shapes: Record<PartName, BufferGeometry> | null
  look: string
  load: Object3D
  loadShape: BufferGeometry | null
  heading: number
  stride: number
  size: number
  cheerUntil: number
  lastHit: number
}

/** Beavers that walk, swim, chop, mine and hammer, and the otter on the lake. */
export class Animals {
  readonly group = new Group()
  private readonly figures = new Map<number, Figure>()
  private readonly crowd = new Crowd()
  private readonly loads = new Map<Good, BufferGeometry>()
  private readonly otter = new Mesh(otterModel().mesh(0.075, true), blocks)
  private otterCheer = -9
  /** 0 before the otter has arrived, 1 when it is in place. */
  private arrival = 0
  /** Work outside this part of the map is not heard. */
  earshot: Window = { left: 0, right: 0, top: 0, bottom: 0 }

  constructor(state: BaseState, private readonly particles: Particles, private readonly nature: Nature) {
    this.otter.castShadow = true
    this.group.add(this.otter, this.crowd.group)
    if (state.otterMet) this.arrival = 1
  }

  /** Animals with their place in the world, for tapping on them. */
  *places(): Iterable<{ id: number | 'otter'; x: number; y: number; z: number }> {
    for (const [id, { group: { position: p } }] of this.figures) yield { id, x: p.x, y: p.y + 0.45, z: p.z }
    if (this.arrival > 0.5) yield { id: 'otter', x: this.otter.position.x, y: this.otter.position.y + 0.3, z: this.otter.position.z }
  }

  cheer(who: number | 'otter' | 'all', time: number): void {
    if (who === 'otter' || who === 'all') this.otterCheer = time
    for (const [id, figure] of this.figures) if (who === id || who === 'all') figure.cheerUntil = time + 1.3
  }

  update(state: BaseState, seconds: number, time: number, lake: number): void {
    const alive = new Set(state.beavers.map((b) => b.id))
    for (const id of this.figures.keys()) if (!alive.has(id)) this.figures.delete(id)
    this.crowd.begin()
    for (const b of state.beavers) {
      this.beaver(state, b, seconds, time)
      const f = this.figures.get(b.id)!
      f.group.updateMatrixWorld()
      for (const name of PARTS) this.crowd.add(f.shapes![name], f.parts[name].matrixWorld)
      if (f.loadShape) this.crowd.add(f.loadShape, f.load.matrixWorld)
    }
    this.crowd.end()
    this.updateOtter(state, seconds, time, lake)
  }

  private beaver(state: BaseState, b: Beaver, seconds: number, time: number): void {
    const { key, parts } = outfit(b)
    let f = this.figures.get(b.id)
    if (!f) {
      f = this.make(b)
      this.figures.set(b.id, f)
    }
    if (f.look !== key) {
      if (f.look) this.particles.burst(f.group.position.x, 0.6, f.group.position.z, [0xffd75e, 0xfff3c4, 0xc99a3c], 22, 2.4)
      f.look = key
      f.shapes = Object.fromEntries(PARTS.map((name) => [name, parts[name].shape])) as Record<PartName, BufferGeometry>
      for (const name of PARTS) {
        f.parts[name].position.set(...parts[name].joint).multiplyScalar(UNIT)
      }
    }

    const p = f.group.position
    const swims = Boolean(state.canals[tileIndex({ x: Math.round(b.x), y: Math.round(b.y) })])
    const [tx, tz] = [b.x + 0.5, b.y + 0.5]
    const [dx, dz] = [tx - p.x, tz - p.z]
    const gap = Math.hypot(dx, dz)
    // Follow the simulation smoothly, and jump when it is far off.
    const follow = gap > 2 ? 1 : 1 - Math.exp(-seconds * 14)
    p.x += dx * follow
    p.z += dz * follow
    p.y += ((swims ? -0.3 : 0) - p.y) * Math.min(1, seconds * 10)
    const walking = b.path.length > 0 && b.rest === 0
    if (walking && gap > 0.002) f.heading = Math.atan2(dx, dz)
    const task = walking ? null : b.task
    const facing = target(state, b)
    if (task && facing) f.heading = Math.atan2(facing.x - p.x, facing.z - p.z)
    let turn = (f.heading - f.group.rotation.y) % (Math.PI * 2)
    if (turn > Math.PI) turn -= Math.PI * 2
    if (turn < -Math.PI) turn += Math.PI * 2
    f.group.rotation.y += turn * Math.min(1, seconds * 11)

    f.stride = walking ? f.stride + seconds * (b.grown ? 11 : 14) : 0
    f.size += ((b.grown ? (0.94 + b.tier * 0.07) * SIZES[b.species] : 0.6 * SIZES[b.species]) - f.size) * Math.min(1, seconds * 2)
    f.group.scale.setScalar(f.size)
    const swing = Math.sin(f.stride) * 0.75
    const { body, head, tail, armLeft, armRight, legLeft, legRight } = f.parts
    const breathe = calm() ? 0 : Math.sin(time * 2.4 + b.id) * 0.012
    legLeft.rotation.x = swing
    legRight.rotation.x = -swing
    armLeft.rotation.x = -swing * 0.8
    armRight.rotation.x = swing * 0.8
    tail.rotation.y = walking ? Math.sin(f.stride) * 0.28 : Math.sin(time * 1.7 + b.id) * 0.12
    tail.rotation.x = 0.12
    body.rotation.x = 0
    body.scale.y = 1 + breathe
    head.rotation.set(0, walking ? 0 : Math.sin(time * 0.6 + b.id * 2) * 0.3, 0)
    if (walking) p.y += Math.abs(Math.sin(f.stride)) * 0.025

    const cheering = time < f.cheerUntil
    if (cheering) {
      p.y = Math.abs(Math.sin((f.cheerUntil - time) * 8)) * 0.28
      armLeft.rotation.x = armRight.rotation.x = -2.7
    } else if (state.raid && b.job === 'guard' && b.grown && this.guard(state, b, f, time)) {
      // Fighting or dizzy
    } else if (task && task.kind !== 'stroll' && task.kind !== 'store' && task.kind !== 'fetch') this.work(b, f, facing, time)

    f.loadShape = b.carry && !cheering ? this.load(b.carry.good) : null
    if (b.carry) {
      armLeft.rotation.x = armRight.rotation.x = -1.35
    }
  }

  /** During a raid: stab at a fox nearby, or sit down after too many bites. */
  private guard(state: BaseState, b: Beaver, f: Figure, time: number): boolean {
    if (b.rest > 0) {
      f.parts.body.rotation.x = 0.35
      f.parts.head.rotation.set(0.5, Math.sin(time * 5) * 0.5, 0)
      f.group.position.y = -0.1
      if (Math.random() < 0.08) this.particles.smoke(b.x + 0.5, 0.9, b.y + 0.5, 0xffd75e)
      return true
    }
    const fox = state.raid?.foxes.find((o) => Math.hypot(o.x - b.x, o.y - b.y) <= 1.7)
    if (!fox) return false
    f.heading = Math.atan2(fox.x - b.x, fox.y - b.y)
    const beat = (time * 1.25 + b.id * 0.37) % 1
    const stab = beat > 0.7 ? Math.sin(((beat - 0.7) / 0.3) * Math.PI) : 0
    f.parts.armRight.rotation.x = -0.9 - stab * 0.7
    f.parts.armLeft.rotation.x = -1.1
    f.parts.body.rotation.x = stab * 0.2
    return true
  }

  /** Swing the tool. Chips fly at the moment it hits. */
  private work(b: Beaver, f: Figure, at: { x: number; z: number } | null, time: number): void {
    const beat = (time * 1.9 + b.id * 0.37) % 1
    const swing = beat < 0.65 ? -0.6 - (beat / 0.65) * 1.7 : -2.3 + ((beat - 0.65) / 0.35) * 2.1
    f.parts.armRight.rotation.x = swing
    f.parts.armLeft.rotation.x = b.job === 'helper' ? swing : -0.5
    f.parts.body.rotation.x = beat < 0.65 ? 0 : 0.12
    const hit = Math.floor(time * 1.9 + b.id * 0.37)
    if (hit === f.lastHit || !at) return
    f.lastHit = hit
    const p = f.group.position
    const { left, right, top, bottom } = this.earshot
    const heard = p.x > left && p.x < right && p.z > top && p.z < bottom
    const [x, z] = [p.x + (at.x - p.x) * 0.55, p.z + (at.z - p.z) * 0.55]
    if (b.task?.kind === 'chop') {
      this.nature.shake(b.task.at.x, b.task.at.y, time)
      this.particles.burst(x, 0.4, z, [0xd2b07c, 0x8a5f3b, 0x698c38], 5)
      if (heard) sfx.chop()
    } else if (b.task?.kind === 'pick') {
      this.particles.burst(x, 0.3, z, [0xa98ad8, 0x7fae4a], 3, 1.2)
    } else if (b.task?.kind === 'mine' || b.task?.kind === 'dig') {
      this.particles.burst(x, 0.45, z, [0xaaa69d, 0x6a6863, 0xffe6a0], 5)
      if (heard) sfx.pick()
    } else {
      this.particles.burst(x, 0.5, z, [0xd2b07c, 0xb58a57], 4)
      if (heard) sfx.hammer()
    }
  }

  private load(good: Good): BufferGeometry {
    if (!this.loads.has(good)) this.loads.set(good, goodModel(good).mesh(0.062, true))
    return this.loads.get(good)!
  }

  private make(b: Beaver): Figure {
    const group = new Group()
    const add = (): Object3D => {
      const part = new Object3D()
      group.add(part)
      return part
    }
    const parts = Object.fromEntries(PARTS.map((name) => [name, add()])) as Record<PartName, Object3D>
    const load = add()
    load.position.set(0, 0.42, 0.4)
    group.position.set(b.x + 0.5, 0, b.y + 0.5)
    return { group, parts, shapes: null, load, loadShape: null, look: '', heading: 0, stride: 0, size: b.grown ? SIZES[b.species] : 0.1, cheerUntil: 0, lastHit: 0 }
  }

  private updateOtter(state: BaseState, seconds: number, time: number, lake: number): void {
    const here = otterHere(state)
    this.arrival = here ? Math.min(1, this.arrival + seconds * 0.45) : 0
    this.otter.visible = here
    const ease = 1 - (1 - this.arrival) ** 3
    const cheer = time - this.otterCheer
    this.otter.position.set(33 - ease * 8 + Math.sin(time * 0.3) * 1.2, lake + 0.02 + Math.sin(time * 1.6) * 0.03, DAM_ROW - 1.5 + Math.sin(time * 0.23) * 0.5)
    this.otter.rotation.set(cheer < 1 ? cheer * Math.PI * 2 : Math.sin(time * 1.3) * 0.06, Math.sin(time * 0.3 + 0.6) * 0.35, 0)
    if (here && Math.random() < seconds * 1.5) this.particles.burst(this.otter.position.x - 0.8, lake + 0.1, this.otter.position.z, [0xcfeaf0], 1, 0.7, 0.07)
  }
}

/** What a working beaver looks at. */
function target(state: BaseState, b: Beaver): { x: number; z: number } | null {
  const { task } = b
  if (!task) return null
  if ('at' in task) return { x: task.at.x + 0.5, z: task.at.y + 0.5 }
  if (task.kind === 'repair') return { x: task.leak + 0.5, z: DAM_ROW + 0.5 }
  if (!('site' in task)) return null
  const site = state.buildings.find((s) => s.id === task.site)
  return site ? { x: site.x + 1, z: site.y + 1 } : null
}
