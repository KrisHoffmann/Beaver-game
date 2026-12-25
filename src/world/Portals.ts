import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import { goodModel } from '../models/nature'
import { portalModel } from '../models/portal'
import type { Good } from '../sim/goods'
import { DAM_ROW } from '../sim/map'
import type { Connection } from '../sim/realm'
import { outdoors, calm } from './view'

/** Left corner of each mouth: the cave is left of the dam, the snow right of it. */
const SPOT = { cave: 5.4, snow: 32.4 }
const DEPTH = DAM_ROW + 0.9
const LENGTH = 1.5
const PIECES = 3

/** Tunnel mouths and road gates at the edge of the map, with the goods that pass through. */
export class Portals {
  readonly group = new Group()
  private look = ''
  private pieces: { mesh: Mesh; x: number; out: boolean; shift: number }[] = []
  private spots: { to: Connection['outpost']; x: number }[] = []

  update(links: readonly Connection[], here: string, time: number): void {
    const look = JSON.stringify(links)
    if (look !== this.look) {
      this.look = look
      this.build(links, here)
    }
    for (const { mesh, x, out, shift } of this.pieces) {
      const part = ((calm() ? 0 : time * 0.28) + shift) % 1
      mesh.position.set(x, 0.1, DEPTH + (out ? 1 - part : part) * LENGTH)
      // They shrink where the canal ends, as if carried off.
      mesh.scale.setScalar(Math.min(1, (out ? part : 1 - part) * 6))
    }
  }

  /** The outpost whose mouth is at this place on the ground. */
  at(x: number, z: number): Connection['outpost'] | null {
    return this.spots.find((s) => x > s.x - 0.4 && x < s.x + 2.6 && z > DEPTH - 2.6 && z < DEPTH + LENGTH + 0.2)?.to ?? null
  }

  private build(links: readonly Connection[], here: string): void {
    for (const child of this.group.children) (child as Mesh).geometry.dispose()
    this.group.clear()
    this.pieces = []
    this.spots = []
    for (const { outpost, link, flow } of links) {
      const left = SPOT[outpost]
      this.spots.push({ to: outpost, x: left })
      const mouth = new Mesh(portalModel(link.kind, link.level).mesh(0.1), outdoors)
      mouth.position.set(left, 0, DEPTH - 0.4)
      mouth.castShadow = mouth.receiveShadow = true
      const bed = new Mesh(new BoxGeometry(1.05, 0.08, LENGTH), link.kind === 'road' ? new MeshStandardMaterial({ color: 0xa79f8f }) : new MeshBasicMaterial({ color: 0x4f9fb4 }))
      bed.position.set(left + 1.1, 0.03, DEPTH + LENGTH / 2)
      this.group.add(mouth, bed)
      const goods = Object.entries(flow) as [Good, 'home' | 'out'][]
      goods.slice(0, PIECES).forEach(([good, way], i) => {
        const mesh = new Mesh(goodModel(good).mesh(0.05), outdoors)
        this.group.add(mesh)
        // Seen from the valley, goods for home come out of the mouth. At an outpost they go in.
        this.pieces.push({ mesh, x: left + 1.1, out: (way === 'out') === (here === 'valley'), shift: i / Math.min(PIECES, goods.length) })
      })
    }
  }
}
