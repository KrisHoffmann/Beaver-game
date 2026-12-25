import { BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial } from 'three'
import { noise } from '../models/voxel'
import { hasWater, machineOn, type BaseState } from '../sim/base'
import { COLS, DIRS, ROWS, neighbour, opposite, tileIndex, type Dir, type Tile } from '../sim/map'
import { CELLS, DEPTH, MARGIN, WIDTH, landHeight, hills } from './land'
import { FLOOR_Y, WATER_Y, linear } from './view'
import { waterMaterial } from './water'

const CHUNK = 8
const ACROSS = Math.ceil((COLS + 2 * MARGIN) / CHUNK)
const DOWN = Math.ceil((ROWS + 2 * MARGIN) / CHUNK)

const LUSH = [0x5a7236, 0x627b39, 0x6a833d, 0x748c44].map(linear)
const DRY = [0x9a8a4c, 0xa39252, 0xab9a5a, 0xb3a263].map(linear)
const SOIL = [0x7b5a3a, 0x6d4f33, 0x85633f].map(linear)
const ROCK = [0x7d7a74, 0x6f6c67, 0x8b877f].map(linear)
const FLOW_X = [0, 1, 0, -1]
const FLOW_Z = [-1, 0, 1, 0]

/** The land in blocks: grass that is green where water reaches, with canals dug out of it. */
export class Ground {
  readonly group = new Group()
  private readonly heights = new Float32Array(WIDTH * DEPTH)
  /** Per tile: what its canal looks like, to notice changes. */
  private readonly looks: string[] = Array.from({ length: COLS * ROWS }, () => '')
  private readonly wet = new Uint8Array(COLS * ROWS)
  private readonly dirty = new Set<number>()
  private readonly land: Mesh[] = []
  private readonly water: Mesh[] = []
  private reach = ''

  constructor(state: BaseState) {
    for (let z = 0; z < DEPTH; z++) for (let x = 0; x < WIDTH; x++) this.heights[z * WIDTH + x] = landHeight((x + 0.5) / CELLS - MARGIN, (z + 0.5) / CELLS - MARGIN)
    const landMaterial = new MeshLambertMaterial({ vertexColors: true })
    const waterLook = waterMaterial(true)
    for (let i = 0; i < ACROSS * DOWN; i++) {
      this.land.push(new Mesh(new BufferGeometry(), landMaterial))
      this.water.push(new Mesh(new BufferGeometry(), waterLook))
      this.land[i]!.receiveShadow = this.water[i]!.receiveShadow = true
      this.group.add(this.land[i]!, this.water[i]!)
      this.dirty.add(i)
    }
    this.look(state)
    this.rebuild(state, Infinity)
  }

  /** Rebuilds a few pieces per frame at most, so a rising lake does not make the game stutter. */
  update(state: BaseState): void {
    this.look(state)
    this.rebuild(state, 2)
  }

  private look(state: BaseState): void {
    const reach = `${state.damLevel}/${state.leaks.length}`
    const moved = reach !== this.reach
    this.reach = reach
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const tile = { x, y }
        const i = tileIndex(tile)
        if (moved) {
          const wet = hasWater(state, tile) ? 1 : 0
          if (wet !== this.wet[i]) this.touch(tile)
          this.wet[i] = wet
        }
        const canal = state.canals[i]
        const look = canal ? `${canal.dir}:${openSides(state, tile).join('')}` : ''
        if (look === this.looks[i]) continue
        this.looks[i] = look
        this.dig(tile, canal ? openSides(state, tile) : null)
        this.touch(tile)
      }
    }
  }

  private touch({ x, y }: Tile): void {
    // A tile at the edge also changes the sides of the piece next to it.
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      this.dirty.add(Math.floor((y + dy + MARGIN) / CHUNK) * ACROSS + Math.floor((x + dx + MARGIN) / CHUNK))
    }
  }

  private dig({ x, y }: Tile, sides: Dir[] | null): void {
    for (let cz = 0; cz < CELLS; cz++) for (let cx = 0; cx < CELLS; cx++) {
      const [midX, midZ] = [cx > 0 && cx < CELLS - 1, cz > 0 && cz < CELLS - 1]
      const open = sides !== null && ((midX && midZ) || sides.some((d) => (d === 0 && midX && cz === 0) || (d === 2 && midX && cz === CELLS - 1) || (d === 1 && midZ && cx === CELLS - 1) || (d === 3 && midZ && cx === 0)))
      this.heights[((y + MARGIN) * CELLS + cz) * WIDTH + (x + MARGIN) * CELLS + cx] = open ? FLOOR_Y : 0
    }
  }

  private rebuild(state: BaseState, most: number): void {
    for (const chunk of [...this.dirty].slice(0, most)) {
      this.dirty.delete(chunk)
      this.build(state, chunk)
    }
  }

  private at(x: number, z: number): number {
    return this.heights[Math.min(DEPTH - 1, Math.max(0, z)) * WIDTH + Math.min(WIDTH - 1, Math.max(0, x))]!
  }

  private build(state: BaseState, chunk: number): void {
    const land = new Quads()
    const water = new Quads()
    const flow: number[] = []
    const [startX, startZ] = [(chunk % ACROSS) * CHUNK * CELLS, Math.floor(chunk / ACROSS) * CHUNK * CELLS]
    const size = 1 / CELLS
    for (let z = startZ; z < Math.min(DEPTH, startZ + CHUNK * CELLS); z++) {
      for (let x = startX; x < Math.min(WIDTH, startX + CHUNK * CELLS); x++) {
        const h = this.at(x, z)
        const [wx, wz] = [x * size - MARGIN, z * size - MARGIN]
        const tile = { x: Math.floor(wx + 0.01), y: Math.floor(wz + 0.01) }
        const onMap = tile.x >= 0 && tile.x < COLS && tile.y >= 0 && tile.y < ROWS
        const wet = h > 1 || (onMap ? this.wet[tileIndex(tile)] === 1 : hasWater(state, tile))
        const dug = h < 0
        const patch = Math.min(3, Math.floor(hills(x * 0.11, z * 0.11) * 2.6 + noise(x, z, 3) * 1.7))
        // A faint chessboard helps to judge distances when building.
        const board = onMap && (tile.x + tile.y) % 2 ? 0.965 : 1
        const top = dug ? SOIL[Math.floor(noise(x, z) * 3)]! : (wet ? LUSH : DRY)[patch]!
        // Corners next to higher ground are darker.
        const corner = (dx: number, dz: number): number => {
          const higher = [this.at(x + dx, z), this.at(x, z + dz), this.at(x + dx, z + dz)].filter((n) => n > h + 0.01).length
          return board * (1 - higher * 0.13)
        }
        land.add([wx, h, wz + size, wx + size, h, wz + size, wx + size, h, wz, wx, h, wz], [0, 1, 0], top, [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)])
        this.sides(land, x, z, h, wx, wz, wet)

        const canal = onMap && dug ? state.canals[tileIndex(tile)] : null
        if (canal && wet) {
          water.add([wx, WATER_Y, wz + size, wx + size, WATER_Y, wz + size, wx + size, WATER_Y, wz, wx, WATER_Y, wz], [0, 1, 0], [1, 1, 1], [1, 1, 1, 1])
          for (let i = 0; i < 4; i++) flow.push(FLOW_X[canal.dir]!, FLOW_Z[canal.dir]!)
        }
      }
    }
    swap(this.land[chunk]!, land.geometry())
    const surface = water.geometry()
    surface.setAttribute('flow', new BufferAttribute(new Float32Array(flow), 2))
    swap(this.water[chunk]!, surface)
  }

  /** Walls down to lower neighbours, with a rim of grass on top. The side facing away is never seen. */
  private sides(land: Quads, x: number, z: number, h: number, wx: number, wz: number, wet: boolean): void {
    const size = 1 / CELLS
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1]] as const) {
      const low = this.at(x + dx, z + dz)
      if (low >= h - 0.01) continue
      const [x0, z0, x1, z1] = dz ? [wx, wz + size, wx + size, wz + size] : dx > 0 ? [wx + size, wz + size, wx + size, wz] : [wx, wz, wx, wz + size]
      const wall = (from: number, to: number, colour: readonly number[], light = 1) =>
        land.add([x0, from, z0, x1, from, z1, x1, to, z1, x0, to, z0], [dx, 0, dz], colour, [light * 0.86, light * 0.86, light, light])
      const rim = Math.max(low, h - (h > 0.3 ? 0.2 : 0.07))
      wall(rim, h, (wet ? LUSH : DRY)[0]!, 0.9)
      for (let to = rim, i = 0; to > low + 0.01; i++) {
        const from = Math.max(low, to - 0.4)
        wall(from, to, (h > 1.5 ? ROCK : SOIL)[Math.floor(noise(Math.floor(x / 2), z + i * 7, i) * 3)]!)
        to = from
      }
    }
  }
}

/** Sides of a canal tile where water or goods pass. */
export function openSides(state: BaseState, tile: Tile): Dir[] {
  const canal = state.canals[tileIndex(tile)]
  if (!canal) return []
  return DIRS.filter((d) => {
    if (d === canal.dir) {
      const next = neighbour(tile, d)
      return Boolean(state.canals[tileIndex(next)] ?? machineOn(state, next))
    }
    const from = neighbour(tile, d)
    return canal.inlets.includes(d) ? machineOn(state, from) !== null : state.canals[tileIndex(from)]?.dir === opposite(d)
  })
}

function swap(mesh: Mesh, geometry: BufferGeometry): void {
  mesh.geometry.dispose()
  mesh.geometry = geometry
  mesh.visible = geometry.getAttribute('position').count > 0
}

/** Collects coloured rectangles into one geometry. */
class Quads {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly colours: number[] = []
  private readonly index: number[] = []

  add(corners: number[], normal: [number, number, number], colour: readonly number[], light: number[]): void {
    const start = this.positions.length / 3
    this.positions.push(...corners)
    for (const l of light) {
      this.normals.push(...normal)
      this.colours.push(colour[0]! * l, colour[1]! * l, colour[2]! * l)
    }
    this.index.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }

  geometry(): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colours), 3))
    geometry.setIndex(this.index)
    return geometry
  }
}
