import { DynamicDrawUsage, Group, InstancedMesh, type BufferGeometry, type Matrix4 } from 'three'
import { blocks } from './view'

const MOST = 80

/** Draws equal body parts of all animals together, so a big village stays fast on a phone. */
export class Crowd {
  readonly group = new Group()
  private readonly batches = new Map<BufferGeometry, InstancedMesh>()

  begin(): void {
    for (const batch of this.batches.values()) batch.count = 0
  }

  add(shape: BufferGeometry, place: Matrix4): void {
    let batch = this.batches.get(shape)
    if (!batch) {
      batch = new InstancedMesh(shape, blocks, MOST)
      batch.instanceMatrix.setUsage(DynamicDrawUsage)
      batch.frustumCulled = false
      batch.castShadow = true
      batch.count = 0
      this.batches.set(shape, batch)
      this.group.add(batch)
    }
    if (batch.count < MOST) batch.setMatrixAt(batch.count++, place)
  }

  end(): void {
    for (const batch of this.batches.values()) {
      batch.visible = batch.count > 0
      batch.instanceMatrix.needsUpdate = true
    }
  }
}
