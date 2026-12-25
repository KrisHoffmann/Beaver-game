import { DynamicDrawUsage, Group, InstancedMesh, Object3D } from 'three'
import { goodModel } from '../models/nature'
import type { BaseState } from '../sim/base'
import { waysOut } from '../sim/forks'
import { RAW_GOODS, type RawGood } from '../sim/goods'
import { tileAt, type Dir } from '../sim/map'
import { WATER_Y, blocks } from './view'

const DX = [0, 1, 0, -1]
const DZ = [-1, 0, 1, 0]
const MOST = 300

/** Goods floating through the canals. */
export class Flow {
  readonly group = new Group()
  private readonly meshes: Record<RawGood, InstancedMesh>
  private readonly dummy = new Object3D()

  constructor() {
    this.meshes = Object.fromEntries(
      RAW_GOODS.map((good) => {
        const mesh = new InstancedMesh(goodModel(good).mesh(good === 'berry' ? 0.07 : 0.062, true), blocks, MOST)
        mesh.instanceMatrix.setUsage(DynamicDrawUsage)
        mesh.frustumCulled = false
        mesh.castShadow = true
        this.group.add(mesh)
        return [good, mesh]
      }),
    ) as unknown as Record<RawGood, InstancedMesh>
  }

  update(state: BaseState, time: number): void {
    const counts: Record<RawGood, number> = Object.fromEntries(RAW_GOODS.map((g) => [g, 0])) as Record<RawGood, number>
    state.canals.forEach((canal, i) => {
      if (!canal?.item || counts[canal.item.kind] >= MOST) return
      const { kind, progress, from } = canal.item
      const tile = tileAt(i)
      // From the side it came in, over the middle, to the side where it leaves
      const out = waysOut(canal, kind)[0]!
      const [side, part] = progress < 0.5 ? [from, 0.5 - progress] : [out, progress - 0.5]
      this.dummy.position.set(tile.x + 0.5 + DX[side]! * part, WATER_Y - 0.05 + Math.sin(time * 3 + i) * 0.012, tile.y + 0.5 + DZ[side]! * part)
      const heading = (dir: Dir) => -Math.atan2(DZ[dir]!, DX[dir]!)
      const [enter, leave] = [heading(((from + 2) % 4) as Dir), heading(out)]
      let turn = leave - enter
      if (turn > Math.PI) turn -= Math.PI * 2
      if (turn < -Math.PI) turn += Math.PI * 2
      // Fish look the other way in their model.
      this.dummy.rotation.y = enter + turn * smooth(progress) + (kind === 'fish' ? Math.PI : 0)
      this.dummy.updateMatrix()
      this.meshes[kind].setMatrixAt(counts[kind]++, this.dummy.matrix)
    })
    for (const good of RAW_GOODS) {
      this.meshes[good].count = counts[good]
      this.meshes[good].instanceMatrix.needsUpdate = true
    }
  }
}
const smooth = (t: number): number => t * t * (3 - 2 * t)
