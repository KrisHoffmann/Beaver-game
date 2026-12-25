import { BufferGeometry, Group, Mesh } from 'three'
import { buildingModel, sawBlade } from '../models/buildings'
import { decorModel } from '../models/decor'
import { goodModel } from '../models/nature'
import { C } from '../models/palette'
import { Vox } from '../models/voxel'
import { isActive, type BaseState, type Building } from '../sim/base'
import { lacking } from '../sim/factory'
import { BARRIERS, BUILDINGS, type BuildingKind, type DecorKind } from '../sim/catalog'
import { COLS, DIRS, neighbour, tileAt, tileIndex } from '../sim/map'
import type { Particles } from './Particles'
import { BLOCK, outdoors, calm } from './view'

const shapes = new Map<string, BufferGeometry>()
export function buildingShape(kind: BuildingKind, level: number): BufferGeometry {
  const key = `${kind}${level}`
  if (!shapes.has(key)) shapes.set(key, buildingModel(kind, level).mesh(BLOCK))
  return shapes.get(key)!
}
export function decorShape(kind: DecorKind, links = 0): BufferGeometry {
  const key = `${kind}:${links}`
  if (!shapes.has(key)) shapes.set(key, decorModel(kind, links).mesh(BLOCK))
  return shapes.get(key)!
}
/** On which sides of a barrier another one stands. */
function linksOf(state: BaseState, index: number): number {
  if (!BARRIERS[state.decor[index]!]) return 0
  return DIRS.reduce<number>((bits, d) => {
    const next = neighbour(tileAt(index), d)
    return next.x >= 0 && next.x < COLS && BARRIERS[state.decor[tileIndex(next)]!] ? bits | (1 << d) : bits
  }, 0)
}

/** Where smoke leaves the chimney, in outdoors, per building and level. */
const CHIMNEYS: Partial<Record<BuildingKind, ([number, number, number] | null)[]>> = {
  lodge: [null, null, [5.5, 19, 6.5], [4.5, 24, 5.5], [4.5, 24, 5.5], [4.5, 24, 5.5]],
  guild: [[16.5, 19, 4.5], [16.5, 20, 4.5], [16.5, 21, 4.5]],
  kitchen: [[14.5, 19, 4.5], [14.5, 19, 4.5], [14.5, 19, 4.5]],
  sawmill: [null, null, [16.5, 21, 4.5]],
  smithy: [[4.5, 21, 4.5], [4.5, 21, 4.5], [4.5, 21, 4.5]],
}

/** A spot inside a building, after it was turned around its middle. */
function turned(b: Building, x: number, z: number): { x: number; z: number } {
  const half = BUILDINGS[b.kind].size / 2
  let [dx, dz] = [x - half, z - half]
  for (let i = 0; i < b.facing; i++) [dx, dz] = [-dz, dx]
  return { x: b.x + half + dx, z: b.y + half + dz }
}

interface Shown {
  group: Group
  look: string
  body: Mesh
  blade: Mesh | null
  /** Counts down after a change, for a little jump. */
  bounce: number
}

/** All buildings and decorations. */
export class Village {
  readonly group = new Group()
  private readonly shown = new Map<number, Shown>()
  private readonly decor = new Map<number, { kind: DecorKind; links: number; mesh: Mesh }>()
  private readonly bladeShape = sawBlade().mesh(BLOCK, true)
  private readonly dish = new Mesh(new BufferGeometry(), outdoors)
  /** Building that is being moved, and therefore shown as a ghost instead. */
  hidden: number | null = null

  constructor(private readonly particles: Particles) {
    this.dish.visible = false
    this.group.add(this.dish)
  }

  nudge(id: number): void {
    const shown = this.shown.get(id)
    if (shown) shown.bounce = 1
  }

  update(state: BaseState, seconds: number, time: number): void {
    const alive = new Set(state.buildings.map((b) => b.id))
    for (const [id, { group }] of this.shown) {
      if (alive.has(id)) continue
      this.group.remove(group)
      this.shown.delete(id)
    }
    for (const b of state.buildings) this.building(state, b, seconds, time)
    this.updateDecor(state)
    this.updateDish(state, time)
  }

  private building(state: BaseState, b: Building, seconds: number, time: number): void {
    const look = `${b.kind}${b.level}/${b.site ? `${b.site.done}-${b.site.trips}` : ''}`
    let shown = this.shown.get(b.id)
    if (shown?.look !== look) {
      if (shown) this.group.remove(shown.group)
      shown = this.make(b, look, shown !== undefined)
      this.shown.set(b.id, shown)
      this.group.add(shown.group)
    }
    const { group, body, blade } = shown
    const half = BUILDINGS[b.kind].size / 2
    group.position.set(b.x + half, 0, b.y + half)
    // Turn along the shortest way.
    const goal = -b.facing * (Math.PI / 2)
    const turn = Math.atan2(Math.sin(goal - group.rotation.y), Math.cos(goal - group.rotation.y))
    group.rotation.y = calm() || Math.abs(turn) < 0.01 ? goal : group.rotation.y + turn * Math.min(1, seconds * 12)
    const spot = (x: number, z: number) => turned(b, x, z)
    group.visible = this.hidden !== b.id
    shown.bounce = Math.max(0, shown.bounce - seconds * 2.6)
    const active = isActive(state, b)
    const busy = active && !lacking(b).length && (b.kind !== 'dock' || (b.ships !== null && state.stock[b.ships] > 0)) && b.output < 3
    const hum = busy && !calm() && b.kind === 'sawmill' ? Math.sin(time * 26) * 0.004 : 0
    body.scale.y = 1 + Math.sin(shown.bounce * Math.PI) * 0.09 + hum
    if (blade) {
      blade.visible = b.level > 0
      if (busy) {
        blade.rotation.z = -time * 9
        if (Math.random() < seconds * 7) this.particles.burst(spot(1.1, 1.25).x, 0.6, spot(1.1, 1.25).z, [C.pale, C.plank], 1, 1.1, 0.07)
      }
    }
    if (b.site?.repair && Math.random() < seconds * 4) this.particles.smoke(b.x + 0.5 + Math.random(), 1, b.y + 1, 0x3a3532)
    const chimney = CHIMNEYS[b.kind]?.[b.level - 1]
    const lit = b.kind === 'kitchen' ? state.kitchen.cooking !== null : b.kind !== 'smithy' || busy
    if (chimney && lit && group.visible && !b.site?.repair && Math.random() < seconds * (b.kind === 'kitchen' ? 5 : 1.6)) {
      const { x, z } = spot(chimney[0] * BLOCK, chimney[2] * BLOCK)
      this.particles.smoke(x, chimney[1] * BLOCK, z)
    }
  }

  private make(b: Building, look: string, changed: boolean): Shown {
    const group = new Group()
    group.rotation.y = -b.facing * (Math.PI / 2)
    const half = BUILDINGS[b.kind].size / 2
    const complete = buildingShape(b.kind, Math.max(1, b.level))
    let shape = complete
    if (b.level === 0 && b.site) {
      // Faces are sorted from bottom to top: draw as far as the beavers have come.
      shape = new BufferGeometry()
      for (const name of ['position', 'normal', 'color']) shape.setAttribute(name, complete.getAttribute(name))
      shape.setIndex(complete.getIndex())
      shape.boundingSphere = complete.boundingSphere
      shape.setDrawRange(0, Math.floor((complete.getIndex()!.count * (0.08 + (b.site.done / b.site.trips) * 0.85)) / 6) * 6)
    }
    const body = new Mesh(shape, outdoors)
    body.castShadow = body.receiveShadow = true
    group.add(body)
    if (b.site) {
      const frame = new Mesh(scaffold(BUILDINGS[b.kind].size), outdoors)
      frame.castShadow = true
      group.add(frame)
    }
    let blade: Mesh | null = null
    if (b.kind === 'sawmill') {
      blade = new Mesh(this.bladeShape, outdoors)
      blade.position.set(0.95, 0.5, 1.25)
      group.add(blade)
    }
    // The group turns around the middle of the building.
    for (const part of group.children) part.position.add({ x: -half, y: 0, z: -half })
    return { group, look, body, blade, bounce: changed ? 1 : 0.8 }
  }

  private updateDecor(state: BaseState): void {
    state.decor.forEach((kind, i) => {
      const old = this.decor.get(i)
      const links = linksOf(state, i)
      if ((old?.kind === kind && old.links === links) || (!old && !kind)) return
      if (old) this.group.remove(old.mesh)
      this.decor.delete(i)
      const { x, y } = tileAt(i)
      if (!kind) {
        if (state.raid) this.particles.burst(x + 0.5, 0.5, y + 0.5, [C.stone, C.wood, C.plank], 18, 2.4)
        return
      }
      const mesh = new Mesh(decorShape(kind, links), outdoors)
      mesh.position.set(x, kind === 'path' ? -0.055 : 0, y)
      mesh.castShadow = kind !== 'path'
      mesh.receiveShadow = true
      this.group.add(mesh)
      this.decor.set(i, { kind, links, mesh })
    })
  }

  /** A finished dish waits above the kitchen. */
  private updateDish(state: BaseState, time: number): void {
    const { ready } = state.kitchen
    const kitchen = state.buildings.find((b) => b.kind === 'kitchen')
    this.dish.visible = Boolean(ready && kitchen)
    if (!ready || !kitchen) return
    if (this.dish.name !== ready) {
      this.dish.name = ready
      this.dish.geometry = goodModel(ready).mesh(BLOCK * 0.9, true)
      this.dish.castShadow = true
    }
    this.dish.position.set(kitchen.x + 1, 2.3 + Math.sin(time * 3) * 0.08, kitchen.y + 1.2)
    this.dish.rotation.y = time * 1.2
  }
}

const frames = new Map<number, BufferGeometry>()
function scaffold(size: number): BufferGeometry {
  if (!frames.has(size)) {
    const v = new Vox()
    const [n, h] = [size * 10, size * 7]
    for (const x of [0, n - 1]) for (const z of [0, n - 1]) v.box(x, 0, z, 1, h, 1, C.plank)
    for (const y of [Math.floor(h / 2), h - 2]) v.box(0, y, n - 1, n, 1, 1, C.pale).box(0, y, 0, 1, 1, n, C.pale).box(n - 1, y, 0, 1, 1, n, C.pale)
    v.box(1, Math.floor(h / 2), n - 3, n - 2, 1, 2, C.wood)
    for (let i = 0; i < h; i += 2) v.box(n - 4, i, n, 3, 1, 1, C.wood)
    frames.set(size, v.mesh(BLOCK))
  }
  return frames.get(size)!
}
