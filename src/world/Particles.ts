import { BoxGeometry, Color, DynamicDrawUsage, InstancedMesh, MeshLambertMaterial, Object3D } from 'three'

export interface Bit {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** Downward pull. Negative makes it drift up, like smoke. */
  fall: number
  life: number
  size: number
  colour: number
}

const MOST = 400

/** Little flying blocks: wood chips, splashes, smoke and confetti. */
export class Particles {
  readonly mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshLambertMaterial(), MOST)
  private bits: (Bit & { age: number })[] = []
  private readonly dummy = new Object3D()
  private readonly colour = new Color()

  constructor() {
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }

  add(bit: Bit): void {
    if (this.bits.length < MOST) this.bits.push({ ...bit, age: 0 })
  }

  burst(x: number, y: number, z: number, colours: number[], count = 10, speed = 1.6, size = 0.1): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const push = speed * (0.3 + Math.random() * 0.7)
      this.add({
        x, y, z, vx: Math.cos(angle) * push * 0.6, vz: Math.sin(angle) * push * 0.6, vy: push * 1.3,
        fall: 6, life: 0.5 + Math.random() * 0.4, size: size * (0.6 + Math.random() * 0.7), colour: colours[i % colours.length]!,
      })
    }
  }

  smoke(x: number, y: number, z: number, colour = 0xb9b2a4): void {
    this.add({ x, y, z, vx: 0.12, vy: 0.55, vz: (Math.random() - 0.5) * 0.1, fall: 0, life: 2.2, size: 0.16 + Math.random() * 0.1, colour })
  }

  update(seconds: number): void {
    this.bits = this.bits.filter((b) => (b.age += seconds) < b.life)
    this.bits.forEach((b, i) => {
      b.vy -= b.fall * seconds
      b.x += b.vx * seconds
      b.y = Math.max(b.fall ? 0.03 : -9, b.y + b.vy * seconds)
      b.z += b.vz * seconds
      const left = 1 - b.age / b.life
      this.dummy.position.set(b.x, b.y, b.z)
      this.dummy.scale.setScalar(b.size * (b.fall ? Math.min(1, left * 2) : Math.sin(Math.PI * Math.min(1, 0.25 + (1 - left) * 0.75)) * 1.3))
      this.dummy.updateMatrix()
      this.mesh.setMatrixAt(i, this.dummy.matrix)
      this.mesh.setColorAt(i, this.colour.set(b.colour))
    })
    this.mesh.count = this.bits.length
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}
