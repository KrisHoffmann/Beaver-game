import { Group, InstancedMesh, Object3D, type BufferGeometry } from 'three'
import { TREE_VARIANTS, depositModel, herbModel, mushroomModel, snowTreeModel, stumpModel, treeModel, tuftModel } from '../models/nature'
import { noise } from '../models/voxel'
import { buildingOn, type BaseState } from '../sim/base'
import { ORES } from '../sim/goods'
import { LANDS, type PlaceId } from '../sim/lands'
import { COLS, DAM_LEFT, DAM_RIGHT, DAM_ROW, ROWS, tileIndex } from '../sim/map'
import { BASIN_FLOOR, MARGIN, landHeight } from './land'
import { BLOCK, outdoors, calm } from './view'

export interface Window {
  left: number
  right: number
  top: number
  bottom: number
}
interface Plant {
  x: number
  y: number
  z: number
  scale: number
  shape: number
}

/** Draws many copies of a few shapes, but only those in view. */
class Copies {
  readonly group = new Group()
  private readonly meshes: InstancedMesh[]
  private readonly dummy = new Object3D()

  constructor(shapes: BufferGeometry[], most: number, shadows = true) {
    this.meshes = shapes.map((shape) => {
      const mesh = new InstancedMesh(shape, outdoors, most)
      mesh.frustumCulled = false
      mesh.castShadow = shadows
      mesh.receiveShadow = true
      this.group.add(mesh)
      return mesh
    })
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
  }

  show(plants: Iterable<Plant>, view: Window, sway: (p: Plant) => number = () => 0): void {
    const counts = this.meshes.map(() => 0)
    for (const p of plants) {
      if (p.x < view.left || p.x > view.right || p.z < view.top || p.z > view.bottom) continue
      const mesh = this.meshes[p.shape]!
      if (counts[p.shape]! >= mesh.instanceMatrix.count) continue
      this.dummy.position.set(p.x, p.y, p.z)
      this.dummy.rotation.z = sway(p)
      this.dummy.scale.setScalar(p.scale)
      this.dummy.updateMatrix()
      mesh.setMatrixAt(counts[p.shape]!++, this.dummy.matrix)
    }
    this.meshes.forEach((mesh, i) => {
      mesh.count = counts[i]!
      mesh.instanceMatrix.needsUpdate = true
    })
  }
}

/** Trees, rocks and small plants. */
export class Nature {
  readonly group = new Group()
  private readonly trees: Copies
  private readonly rocks = new Copies(ORES.flatMap((ore) => [0, 1].map((i) => depositModel(ore, i).mesh(BLOCK))), 60)
  private readonly herbs = new Copies([herbModel().mesh(BLOCK)], 120)
  private readonly tufts = new Copies((['grass', 'flower', 'reed'] as const).map((k) => tuftModel(k).mesh(0.07)), 700, false)
  private readonly border: Plant[]
  private readonly small: (Plant & { free: boolean })[]
  /** Trees that were just hit shake for a moment. */
  private readonly shaken = new Map<number, number>()

  constructor(place: PlaceId) {
    const model = { valley: treeModel, snow: snowTreeModel, cave: mushroomModel }[place]
    this.trees = new Copies([...Array.from({ length: TREE_VARIANTS }, (_, i) => model(i).coarse().mesh(BLOCK * 2)), stumpModel().mesh(BLOCK)], 400)
    this.border = place === 'cave' ? [] : borderTrees(place)
    this.small = place === 'cave' ? [] : smallPlants(place)
    this.group.add(this.herbs.group, this.trees.group, this.rocks.group, this.tufts.group)
  }

  shake(x: number, y: number, time: number): void {
    this.shaken.set(tileIndex({ x, y }), time)
  }

  dispose(): void {
    for (const copies of [this.trees, this.rocks, this.herbs, this.tufts]) copies.dispose()
  }

  update(state: BaseState, view: Window, time: number): void {
    const wide = { left: view.left - 2, right: view.right + 2, top: view.top - 1, bottom: view.bottom + 3 }
    const still = calm()
    const wild = state.trees.filter((t) => t.kind === 'tree').map((t) => {
      const variety = noise(t.x, t.y, 1)
      const size = 0.85 + noise(t.y, t.x, 2) * 0.4
      // A felled tree is a stump first, and then a sapling that grows up.
      const grown = t.regrow === 0 ? 1 : t.regrow > 45 ? 0 : 1 - t.regrow / 50
      return { x: t.x + 0.5, y: 0, z: t.y + 0.5, shape: grown ? Math.floor(variety * TREE_VARIANTS) : TREE_VARIANTS, scale: grown ? size * grown : 1 }
    })
    this.trees.show([...wild, ...this.border], wide, (p) => {
      const hit = time - (this.shaken.get(tileIndex({ x: Math.floor(p.x), y: Math.floor(p.z) })) ?? -9)
      const jolt = hit < 0.35 ? Math.sin(hit * 40) * 0.07 * (1 - hit / 0.35) : 0
      return still || p.shape === TREE_VARIANTS ? 0 : jolt + Math.sin(time * 1.1 + p.x * 0.7 + p.z) * 0.012
    })
    this.herbs.show(state.trees.filter((t) => t.kind === 'herb').map((t) => ({ x: t.x + 0.5, y: 0, z: t.y + 0.5, shape: 0, scale: t.regrow ? 0.45 : 1.05 })), wide)
    // Ore deep in the rock can be seen from above, so the player knows where to dig.
    this.rocks.show(LANDS[state.place].deposits.map((b) => ({ x: b.x, y: 0, z: b.y, scale: 1, shape: ORES.indexOf(b.good) * 2 + (b.x % 2) })), wide)
    this.tufts.show(this.small.filter((p) => p.free || isBare(state, Math.floor(p.x), Math.floor(p.z))), wide)
  }
}

const isBare = (state: BaseState, x: number, y: number): boolean =>
  !state.canals[tileIndex({ x, y })] && !state.decor[tileIndex({ x, y })] && !buildingOn(state, { x, y })

/** Dense forest on the hills around the map. */
function borderTrees(place: PlaceId): Plant[] {
  const trees: Plant[] = []
  for (let y = -MARGIN; y < ROWS + MARGIN; y++) for (let x = -MARGIN; x < COLS + MARGIN; x++) {
    const onMap = x >= 0 && x < COLS && y > DAM_ROW && y < ROWS
    // Leave the cliff edges open, so the lake and the village stay visible.
    const nearLake = y <= DAM_ROW && x > DAM_LEFT - 3 && x < DAM_RIGHT + 3
    if (onMap || noise(x, y, 11) > (nearLake && y > -3 ? 0.12 : 0.62)) continue
    const [px, pz] = [x + 0.25 + noise(x, y, 12) * 0.5, y + 0.25 + noise(x, y, 13) * 0.5]
    const ground = landHeight(px, pz, place)
    if (ground <= BASIN_FLOOR) continue
    trees.push({ x: px, y: ground, z: pz, scale: 0.9 + noise(x, y, 14) * 0.5, shape: noise(x, y, 15) < 0.75 ? Math.floor(noise(x, y, 16) * 2) : 2 })
  }
  return trees
}

function smallPlants(place: PlaceId): (Plant & { free: boolean })[] {
  const plants: (Plant & { free: boolean })[] = []
  for (let i = 0; i < (place === 'snow' ? 250 : 1300); i++) {
    const [x, z] = [noise(i, 21) * COLS, DAM_ROW + 1.6 + noise(i, 22) * (ROWS - DAM_ROW - 2)]
    plants.push({ x, y: 0, z, scale: 0.7 + noise(i, 23) * 0.6, shape: noise(i, 24) < 0.9 ? 0 : 1, free: false })
  }
  for (let i = 0; i < 60; i++) {
    const side = i % 2 ? DAM_LEFT - 0.2 - noise(i, 31) * 1.2 : DAM_RIGHT + 1.2 + noise(i, 31) * 1.2
    const z = noise(i, 32) * 7.5
    const ground = landHeight(side, z, place)
    if (ground > 0) plants.push({ x: side, y: ground, z, scale: 1 + noise(i, 33) * 0.6, shape: 2, free: true })
  }
  return plants
}
