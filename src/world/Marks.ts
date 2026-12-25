import { BoxGeometry, CircleGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, RingGeometry, type BufferGeometry } from 'three'
import type { Tile } from '../sim/map'

/** Something being placed: its shape, where, and whether it may stand there. */
export interface Ghost {
  shape: BufferGeometry
  at: Tile
  size: number
  allowed: boolean
  facing: number
}

/** How far something reaches, around the middle of a building. */
export interface Reach {
  x: number
  z: number
  r: number
  /** Others are fainter than the one it is about. */
  main: boolean
}
const LINE = 0.09

/** Helpers on the ground while the player digs or builds. */
export class Marks {
  readonly group = new Group()
  private readonly tiles = new InstancedMesh(new BoxGeometry(0.92, 0.04, 0.92), new MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), 400)
  private readonly look = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82 })
  private readonly ghost = new Mesh(undefined, this.look)
  private readonly dummy = new Object3D()
  private readonly colour = new Color()

  constructor() {
    this.tiles.instanceMatrix.setUsage(DynamicDrawUsage)
    this.tiles.frustumCulled = false
    this.tiles.renderOrder = 1
    this.ghost.castShadow = true
    this.ghost.visible = false
    this.group.add(this.tiles, this.ghost)
  }

  private readonly rings: Mesh[] = []
  private readonly line = [0.95, 0.4].map((opacity) => new MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity, depthWrite: false }))
  private readonly glow = [0.16, 0.05].map((opacity) => new MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity, depthWrite: false }))
  private reach = ''

  /** Circles that show how far towers reach. */
  circles(all: readonly Reach[]): void {
    const look = JSON.stringify(all)
    if (look === this.reach) return
    this.reach = look
    for (const mesh of this.rings) mesh.geometry.dispose()
    this.group.remove(...this.rings)
    this.rings.length = 0
    for (const { x, z, r, main } of all) for (const part of ['line', 'glow'] as const) {
      const mesh = new Mesh(part === 'line' ? new RingGeometry(r - LINE, r, 72) : new CircleGeometry(r, 48), this[part][main ? 0 : 1])
      mesh.rotation.x = -Math.PI / 2
      mesh.position.set(x, part === 'line' ? 0.07 : 0.06, z)
      mesh.renderOrder = 2
      this.rings.push(mesh)
    }
    if (this.rings.length) this.group.add(...this.rings)
  }

  update(path: readonly Tile[], ghost: Ghost | null, time: number): void {
    let count = 0
    const mark = ({ x, y }: Tile, colour: number, width = 1) => {
      if (count >= 400) return
      this.dummy.position.set(x + 0.5, 0.05, y + 0.5)
      this.dummy.scale.set(width, 1, width)
      this.dummy.updateMatrix()
      this.tiles.setMatrixAt(count, this.dummy.matrix)
      this.tiles.setColorAt(count++, this.colour.set(colour))
    }
    path.forEach((t, i) => mark(t, (i + Math.floor(time * 8)) % 4 === 0 ? 0xd8f4f8 : 0x4fb4cc))
    if (ghost) {
      const { at, size, allowed, shape, facing } = ghost
      for (let i = 0; i < size * size; i++) mark({ x: at.x + (i % size), y: at.y + Math.floor(i / size) }, allowed ? 0xb4f07a : 0xe0543f, 1.4)
      this.ghost.geometry = shape
      // The shape starts in its corner but turns around its middle.
      const [half, turn] = [size / 2, (-facing * Math.PI) / 2]
      this.ghost.rotation.y = turn
      this.ghost.position.set(at.x + half - half * (Math.cos(turn) + Math.sin(turn)), 0.12 + Math.sin(time * 4) * 0.04, at.y + half - half * (Math.cos(turn) - Math.sin(turn)))
      this.look.color.set(allowed ? 0xffffff : 0xff9080)
    }
    this.ghost.visible = ghost !== null
    this.tiles.count = count
    this.tiles.instanceMatrix.needsUpdate = true
    if (this.tiles.instanceColor) this.tiles.instanceColor.needsUpdate = true
  }
}
