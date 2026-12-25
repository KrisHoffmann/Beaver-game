import { Group, Mesh } from 'three'
import { C } from '../models/palette'
import { banner, stoneWalls } from '../models/parts'
import { Vox, noise } from '../models/voxel'
import type { BaseState } from '../sim/base'
import { DAM_LEFT, DAM_RIGHT, DAM_ROW } from '../sim/map'
import { LOOKS, type Look } from './looks'
import type { Particles } from './Particles'
import { BLOCK, blocks } from './view'

/** Height of the wall per dam level. */
export const WALL_HEIGHT = [0.9, 1.5, 2.1, 2.4, 2.7, 3, 3.2, 3.4, 3.6]
const LENGTH = (DAM_RIGHT - DAM_LEFT + 1) * 10

/** The dam: stacked trunks with stone buttresses. A higher level looks sturdier. */
export class DamWall {
  readonly group = new Group()
  private level = 0
  private mesh = new Mesh()
  private bounce = 0

  constructor(private readonly particles: Particles) {
    this.group.position.set(DAM_LEFT, 0, DAM_ROW)
    this.group.add(this.mesh)
  }

  update(state: BaseState, seconds: number): void {
    if (state.damLevel !== this.level) {
      this.group.remove(this.mesh)
      this.mesh.geometry.dispose()
      this.mesh = new Mesh(damModel(state.damLevel, LOOKS[state.place]).mesh(BLOCK), blocks)
      this.mesh.castShadow = this.mesh.receiveShadow = true
      this.group.add(this.mesh)
      this.bounce = this.level ? 1 : 0
      this.level = state.damLevel
    }
    this.bounce = Math.max(0, this.bounce - seconds * 1.4)
    this.mesh.scale.y = 1 - this.bounce ** 2 * 0.35
    for (const leak of state.leaks) {
      for (let i = 0; i < 2; i++) {
        this.particles.add({
          x: leak.x + 0.5 + (Math.random() - 0.5) * 0.2, y: 0.6, z: DAM_ROW + 1.02,
          vx: (Math.random() - 0.5) * 0.5, vy: 0.5, vz: 1.4 + Math.random() * 0.6,
          fall: 5, life: 0.55, size: 0.13, colour: Math.random() < 0.4 ? 0xcfeaf0 : 0x4f9fb8,
        })
      }
    }
  }
}

function damModel(level: number, { trunks, crest }: Look): Vox {
  const v = new Vox()
  const height = Math.round(WALL_HEIGHT[level - 1]! * 10)
  for (let row = 0; row * 3 < height; row++) {
    // Trunks of uneven length, the lower ones sticking out further
    const front = 8 - Math.floor((row * 3) / Math.max(1, height / 3))
    for (let x = 0, i = 0; x < LENGTH; i++) {
      const length = Math.min(LENGTH - x, 14 + Math.floor(noise(i, row, 5) * 16))
      const tone = trunks[Math.floor(noise(i, row, 9) * 4)]!
      const depth = front + (noise(i, row, 2) > 0.6 ? 1 : 0)
      v.box(x, row * 3, 1, length, 3, depth, tone, 0.07).cut(x, row * 3 + 2, depth, length, 1, 1)
      v.box(x, row * 3, depth, 1, 2, 1, C.pale)
      x += length
    }
  }
  // Mud and grass on top, stones at the foot
  for (let x = 0; x < LENGTH; x++) {
    v.box(x, height, 1, 1, 1, 6, noise(x, 1) > 0.45 ? crest[0] : crest[1], 0.08)
    if (noise(x, 7) > 0.82) v.box(x, 0, 9, 2, 1 + Math.floor(noise(x, 8) * 2), 1, C.stone)
  }
  const step = level === 1 ? 50 : level === 2 ? 40 : level < 5 ? 25 : 20
  for (let x = step / 2; x < LENGTH; x += step) {
    const at = Math.round(x) - 2
    if (level === 1) v.box(at, 0, 8, 2, height + 3, 2, C.bark).box(at, height + 3, 8, 2, 1, 2, C.pale)
    else {
      stoneWalls(v, at - 1, 0, 5, 5, height + 1, 5)
      v.box(at - 1, height + 1, 5, 5, 1, 5, C.stoneLight)
      if (level >= 4) v.box(at - 1, Math.round(height / 2), 10, 5, 1, 1, C.iron).box(at - 1, 2, 10, 5, 1, 1, C.iron)
      if (level >= 5) banner(v, at + 3, height + 2, 6, 9, level >= 6 ? C.teal : C.red)
      if (level >= 6) v.box(at - 1, height + 1, 5, 5, 1, 5, C.gold).box(at, height + 8, 7, 3, 2, 1, 0x6fd0d8)
      if (level >= 3) v.box(at + 1, height + 2, 7, 1, 3, 1, C.bark).box(at, height + 5, 6, 3, 2, 3, C.glow, 0).box(at, height + 7, 6, 3, 1, 3, C.iron)
    }
  }
  // The last levels: a band of gold, crystals on the crest, and the golden beaver in the middle.
  if (level >= 7) v.box(0, height - 1, 7, LENGTH, 1, 1, C.gold)
  if (level >= 8) for (let x = 10; x < LENGTH; x += 20) v.box(x - 1, height + 1, 3, 3, 3, 3, 0x6fd0d8).box(x, height + 4, 4, 1, 3, 1, 0x8fe0e4)
  if (level === 9) {
    const x = LENGTH / 2 - 5
    v.box(x - 2, height + 1, 1, 14, 3, 8, C.stoneLight).box(x, height + 4, 2, 10, 9, 6, C.gold).box(x + 1, height + 13, 2, 8, 6, 6, C.gold)
    v.box(x + 1, height + 19, 3, 2, 2, 2, C.gold).box(x + 7, height + 19, 3, 2, 2, 2, C.gold).box(x + 2, height + 16, 8, 1, 1, 1, C.dark, 0).box(x + 7, height + 16, 8, 1, 1, 1, C.dark, 0)
    v.box(x + 3, height + 14, 8, 4, 2, 1, C.pale).box(x + 4, height + 12, 8, 2, 2, 1, 0xffffff, 0)
  }
  return v
}
