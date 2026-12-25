import { BufferGeometry, Group, Mesh } from 'three'
import { goodModel } from '../models/nature'
import { boatModel, forkModel, lighthouseModel } from '../models/shore'
import type { BaseState } from '../sim/base'
import type { Good } from '../sim/goods'
import { tileAt } from '../sim/map'
import { BLOCK, blocks, calm } from './view'

const BOAT = { x: 23, z: 4.6 }
const HOUSE = { x: 12.2, z: 4 }

/** On and around the water: the traders' boat, the colony lighthouse and splitters in canals. */
export class Shore {
  readonly group = new Group()
  private readonly boat = solid(boatModel().mesh(BLOCK))
  private readonly house = solid(new BufferGeometry())
  private readonly gates = new Group()
  private readonly gate = forkModel().mesh(BLOCK, true)
  private readonly goods = new Map<Good, BufferGeometry>()
  private stage = -1
  private forks = ''
  private height = 0
  /** 0 when the boat lies at the dam, 1 when it is gone. */
  private away = 1

  constructor() {
    this.group.add(this.boat, this.house, this.gates)
  }

  update(state: BaseState, seconds: number, time: number, height: number): void {
    this.height = height
    const valley = state.place === 'valley'
    this.away += Math.sign((valley && state.market.orders.length ? 0 : 1) - this.away) * Math.min(seconds * 0.4, Math.abs((valley && state.market.orders.length ? 0 : 1) - this.away))
    this.boat.visible = valley && this.away < 1
    const rock = calm() ? 0 : Math.sin(time * 1.3)
    this.boat.position.set(BOAT.x + this.away * this.away * 14, height - 0.12 + rock * 0.03, BOAT.z - this.away * 3)
    this.boat.rotation.x = rock * 0.025
    const stage = valley ? state.shared.colony : 0
    this.house.visible = valley && stage > 0
    this.house.position.set(HOUSE.x, height - 0.35, HOUSE.z - 1)
    if (stage !== this.stage) {
      this.stage = stage
      this.house.geometry.dispose()
      this.house.geometry = lighthouseModel(stage).mesh(BLOCK)
    }
    this.splitters(state)
  }

  private splitters(state: BaseState): void {
    const all = state.canals.flatMap((c, i) => (c?.fork ? [{ i, only: c.fork.only }] : []))
    const look = JSON.stringify(all)
    if (look === this.forks) return
    this.forks = look
    this.gates.clear()
    for (const { i, only } of all) {
      const { x, y } = tileAt(i)
      const gate = solid(this.gate)
      gate.position.set(x + 0.5, 0, y + 0.5)
      this.gates.add(gate)
      if (!only) continue
      if (!this.goods.has(only)) this.goods.set(only, goodModel(only).mesh(0.07, true))
      const sign = solid(this.goods.get(only)!)
      sign.position.set(x + 0.5, 0.72, y + 0.5)
      this.gates.add(sign)
    }
  }

  /** What lies on the water at this place. `ground` gives the point at a height above the land. */
  at(state: BaseState, ground: (height: number) => { x: number; z: number } | null): 'market' | 'colony' | null {
    const near = (p: { x: number; z: number } | null, x: number, z: number, w: number) => p !== null && p.x > x && p.x < x + w && p.z > z && p.z < z + 2.4
    for (const above of [2, 1, 0]) {
      const p = ground(this.height + above)
      if (this.boat.visible && near(p, BOAT.x, BOAT.z - 0.6, 3)) return 'market'
      if (state.shared.colony > 0 && this.house.visible && near(p, HOUSE.x, HOUSE.z - 1, 2.2)) return 'colony'
    }
    return null
  }
}

function solid(shape: BufferGeometry): Mesh {
  const mesh = new Mesh(shape, blocks)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
