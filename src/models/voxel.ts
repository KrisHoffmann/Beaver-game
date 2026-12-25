import { BufferAttribute, BufferGeometry, Color } from 'three'

/** A model made of small blocks: x to the right, y up, z towards the viewer. */
export class Vox {
  private readonly cells = new Map<number, number>()

  static key = (x: number, y: number, z: number): number => (x + 64) * 65536 + (y + 64) * 256 + (z + 64)

  has(x: number, y: number, z: number): boolean {
    return this.cells.has(Vox.key(x, y, z))
  }

  /** Fill a box. `vary` gives each block a slightly different shade. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, colour: number, vary = 0.06): this {
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) for (let k = z; k < z + d; k++) this.set(i, j, k, colour, vary)
    return this
  }

  set(x: number, y: number, z: number, colour: number, vary = 0.06): this {
    this.cells.set(Vox.key(x, y, z), shade(colour, 1 + (noise(x, y, z) - 0.5) * 2 * vary))
    return this
  }

  cut(x: number, y: number, z: number, w: number, h: number, d: number): this {
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) for (let k = z; k < z + d; k++) this.cells.delete(Vox.key(i, j, k))
    return this
  }

  /** Rounded blob, for leaves, rocks and mounds. */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, colours: number[], rough = 0.25): this {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) {
      const r = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2
      if (r > 1 - noise(x, y, z) * rough) continue
      // Lighter towards the top, as if the sun has worked on it.
      const tone = (y - cy + ry) / (2 * ry) + (noise(z, x, y) - 0.5) * 0.5
      this.set(x, y, z, colours[Math.max(0, Math.min(colours.length - 1, Math.floor(tone * colours.length)))]!, 0.05)
    }
    return this
  }

  /** Copy another model into this one. */
  add(other: Vox, dx: number, dy: number, dz: number): this {
    for (const [key, colour] of other.cells) {
      const [x, y, z] = unpack(key)
      this.cells.set(Vox.key(x + dx, y + dy, z + dz), colour)
    }
    return this
  }

  /** The same shape in blocks twice as large, for things that appear by the hundred. */
  coarse(): Vox {
    const groups = new Map<number, { count: number; colour: number }>()
    for (const [key, colour] of this.cells) {
      const [x, y, z] = unpack(key).map((n) => Math.floor(n / 2)) as Triple
      const group = groups.get(Vox.key(x, y, z)) ?? { count: 0, colour }
      group.count++
      groups.set(Vox.key(x, y, z), group)
    }
    const result = new Vox()
    for (const [key, { count, colour }] of groups) if (count >= 3) result.cells.set(key, colour)
    return result
  }

  /**
   * Turn into a mesh of visible faces with soft shading in the corners.
   * Faces are ordered from bottom to top, so a building can be revealed while it is being built.
   * The camera never turns, so things that do not turn either can leave out their back and bottom.
   */
  mesh(unit: number, turns = false): BufferGeometry {
    const cells = [...this.cells].map(([key, colour]) => [unpack(key), colour] as const).sort((a, b) => a[0][1] - b[0][1])
    const positions: number[] = []
    const normals: number[] = []
    const colours: number[] = []
    const index: number[] = []
    const colour = new Color()
    for (const [[x, y, z], hex] of cells) {
      colour.set(hex)
      for (const face of FACES) {
        const [nx, ny, nz] = face.normal
        if (!turns && (ny < 0 || nz < 0)) continue
        if (this.has(x + nx, y + ny, z + nz)) continue
        const start = positions.length / 3
        const light = face.corners.map(([cx, cy, cz]) => {
          // Neighbours in front of this face that touch this corner
          const [sx, sy, sz] = [cx * 2 - 1, cy * 2 - 1, cz * 2 - 1]
          const at = (a: number, b: number, c: number) => (this.has(x + (nx || a * sx), y + (ny || b * sy), z + (nz || c * sz)) ? 1 : 0)
          const [one, two] = nx ? [at(0, 1, 0), at(0, 0, 1)] : ny ? [at(1, 0, 0), at(0, 0, 1)] : [at(1, 0, 0), at(0, 1, 0)]
          return AO[one && two ? 0 : 3 - one - two - at(1, 1, 1)]!
        })
        face.corners.forEach(([cx, cy, cz], i) => {
          positions.push((x + cx) * unit, (y + cy) * unit, (z + cz) * unit)
          normals.push(nx, ny, nz)
          colours.push(colour.r * light[i]!, colour.g * light[i]!, colour.b * light[i]!)
        })
        // Split along the brighter diagonal, otherwise the shading shows a crease.
        const flip = light[0]! + light[2]! < light[1]! + light[3]!
        index.push(...(flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]).map((i) => start + i))
      }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3))
    geometry.setIndex(index)
    return geometry
  }
}

const AO = [0.5, 0.68, 0.84, 1]
type Triple = [number, number, number]
const FACES: { normal: Triple; corners: Triple[] }[] = [
  { normal: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { normal: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { normal: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { normal: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { normal: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
]

const unpack = (key: number): Triple => [Math.floor(key / 65536) - 64, (Math.floor(key / 256) % 256) - 64, (key % 256) - 64]

export function noise(x: number, y: number, z = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return n - Math.floor(n)
}

export function shade(colour: number, factor: number): number {
  const part = (shift: number) => Math.max(0, Math.min(255, Math.round(((colour >> shift) & 255) * factor)))
  return (part(16) << 16) | (part(8) << 8) | part(0)
}
