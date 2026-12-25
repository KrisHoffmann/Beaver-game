import { Group, Mesh, type BufferGeometry } from 'three'
import { raiderParts, type FoxParts } from '../models/raiders'
import { goodModel } from '../models/nature'
import { sfx } from '../sfx'
import type { BaseState, Building } from '../sim/base'
import { BUILDINGS } from '../sim/catalog'
import type { Good } from '../sim/goods'
import { TRAITS } from '../sim/pack'
import type { Fox } from '../sim/raid'
import { tileIndex } from '../sim/map'
import type { Particles } from './Particles'
import { blocks } from './view'

const UNIT = 0.065
type PartName = keyof FoxParts
const PARTS: PartName[] = ['body', 'head', 'tail', 'legs', 'legsBack']
const TOWER_TOP = [2, 2.3, 2.6, 2.9, 3.2, 3.5]

interface Figure {
  group: Group
  parts: Record<PartName, Mesh>
  load: Mesh
  fox: Fox
  stride: number
}

/** Foxes that sneak in at night, and what the towers throw at them. */
export class Raiders {
  readonly group = new Group()
  private readonly figures = new Map<number, Figure>()
  private readonly shapes = new Map<string, Record<PartName, BufferGeometry>>()
  private readonly loads = new Map<Good, BufferGeometry>()
  private readonly stones: Mesh[] = []
  private readonly stone = goodModel('stone').mesh(0.045, true)

  constructor(private readonly particles: Particles) {}

  update(state: BaseState, seconds: number, time: number): void {
    const foxes = state.raid?.foxes ?? []
    const alive = new Set(foxes.map((f) => f.id))
    for (const [id, { group, fox }] of this.figures) {
      if (alive.has(id)) continue
      this.group.remove(group)
      this.figures.delete(id)
      if (Math.hypot(fox.x - fox.den.x, fox.y - fox.den.y) < 1.5 || !state.raid && !state.report) continue
      this.particles.burst(group.position.x, 0.4, group.position.z, [0xcfc8b8, 0xc2632b, 0xe6dcc4], fox.chief ? 40 : 18, 2.2, 0.13)
      sfx.yelp()
    }
    for (const fox of foxes) this.fox(state, fox, seconds, time)
    this.throwStones(state)
  }

  private fox(state: BaseState, fox: Fox, seconds: number, time: number): void {
    let f = this.figures.get(fox.id)
    if (!f) this.figures.set(fox.id, (f = this.make(state, fox)))
    if (fox.health < f.fox.health) this.particles.burst(f.group.position.x, 0.5, f.group.position.z, [0xfff3c4, 0xc2632b], 7, 1.8, 0.08)
    f.fox = fox
    const p = f.group.position
    const swims = Boolean(state.canals[tileIndex({ x: Math.round(fox.x), y: Math.round(fox.y) })])
    const follow = 1 - Math.exp(-seconds * 14)
    p.x += (fox.x + 0.5 - p.x) * follow
    p.z += (fox.y + 0.5 - p.z) * follow
    p.y += ((swims ? -0.28 : 0) - p.y) * Math.min(1, seconds * 10)
    const middle = (b: Building) => ({ x: b.x + (BUILDINGS[b.kind].size - 1) / 2, y: b.y + (BUILDINGS[b.kind].size - 1) / 2 })
    const far = (b: Building) => Math.hypot(middle(b).x - fox.x, middle(b).y - fox.y)
    const next = fox.phase === 'steal' ? state.buildings.filter((b) => TRAITS[fox.kind].wants.includes(b.kind)).map((b) => ({ ...middle(b), far: far(b) })).sort((a, b) => a.far - b.far)[0] : fox.path[0]
    if (next && Math.hypot(next.x - fox.x, next.y - fox.y) > 0.05) {
      let turn = (Math.atan2(next.x - fox.x, next.y - fox.y) - f.group.rotation.y) % (Math.PI * 2)
      if (turn > Math.PI) turn -= Math.PI * 2
      if (turn < -Math.PI) turn += Math.PI * 2
      f.group.rotation.y += turn * Math.min(1, seconds * 10)
    }
    const { head, tail, legs, legsBack, body } = f.parts
    // Work only counts up while it bites through something or steals.
    const busy = fox.work > 0
    f.stride = busy ? 0 : f.stride + seconds * 15
    legs.rotation.x = Math.sin(f.stride) * 0.6
    legsBack.rotation.x = -Math.sin(f.stride) * 0.6
    body.position.y = busy ? 0 : Math.abs(Math.sin(f.stride)) * 0.05
    tail.rotation.set(0.35, Math.sin(time * 6 + fox.id) * 0.3, 0)
    head.rotation.x = busy ? 0.35 + Math.sin(time * 22) * 0.3 : 0.05
    if (busy && (fox.phase !== 'steal' || fox.kind !== 'thief') && Math.random() < seconds * 9) this.particles.burst(p.x + Math.sin(f.group.rotation.y) * 0.6, 0.4, p.z + Math.cos(f.group.rotation.y) * 0.6, [0xb58a57, 0x8d8a84], 2, 1.4, 0.07)
    f.load.visible = fox.loot !== null
    if (fox.loot) {
      const { good } = fox.loot
      if (!this.loads.has(good)) this.loads.set(good, goodModel(good).mesh(0.055, true))
      f.load.geometry = this.loads.get(good)!
    }
  }

  private make(state: BaseState, fox: Fox): Figure {
    const look = fox.chief ? 'chief' : fox.kind
    const model = raiderParts(state.place, fox.chief, fox.kind)
    if (!this.shapes.has(look)) this.shapes.set(look, Object.fromEntries(PARTS.map((n) => [n, model[n].vox.mesh(UNIT, true)])) as Record<PartName, BufferGeometry>)
    const group = new Group()
    const add = (shape?: BufferGeometry): Mesh => {
      const mesh = new Mesh(shape, blocks)
      mesh.castShadow = true
      group.add(mesh)
      return mesh
    }
    const parts = Object.fromEntries(
      PARTS.map((name) => {
        const mesh = add(this.shapes.get(look)![name])
        mesh.position.set(...model[name].joint).multiplyScalar(UNIT)
        return [name, mesh]
      }),
    ) as Record<PartName, Mesh>
    const load = add()
    load.position.set(0, 0.62, -0.05)
    group.position.set(fox.x + 0.5, 0, fox.y + 0.5)
    group.scale.setScalar((fox.chief ? 1.7 : 1) * (state.place === 'snow' ? 1.2 : 1))
    this.group.add(group)
    return { group, parts, load, fox, stride: 0 }
  }

  private throwStones(state: BaseState): void {
    const shots = state.raid?.shots ?? []
    if (shots.length > this.stones.filter((s) => s.visible).length) sfx.throw()
    while (this.stones.length < shots.length) {
      const mesh = new Mesh(this.stone, blocks)
      this.stones.push(mesh)
      this.group.add(mesh)
    }
    this.stones.forEach((mesh, i) => {
      const shot = shots[i]
      const tower = shot && state.buildings.find((b) => b.id === shot.tower)
      const fox = shot && this.figures.get(shot.fox)
      mesh.visible = Boolean(tower && fox)
      if (!shot || !tower || !fox) return
      const t = Math.min(1, shot.flown)
      const [x, y, z] = [tower.x + 0.5, tower.kind === 'catapult' ? 1.6 : TOWER_TOP[tower.level - 1]!, tower.y + 0.5]
      const to = fox.group.position
      mesh.position.set(x + (to.x - x) * t, y + (0.4 - y) * t + Math.sin(t * Math.PI) * (shot.splash ? 2.6 : 0.6), z + (to.z - z) * t)
      mesh.scale.setScalar(shot.splash ? 2.4 : 1)
      mesh.rotation.set(t * 9, t * 7, 0)
    })
  }
}
