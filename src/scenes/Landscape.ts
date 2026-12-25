import type * as Phaser from 'phaser'
import { hasWater, type BaseState } from '../sim/base'
import { DAM_ROW } from '../sim/map'
import { paintCanals, paintGrid } from './paintCanals'
import { MARGIN, PAINT_H, PAINT_W, paintTerrain, type Ctx, type Pictures } from './paintTerrain'
import { RES } from './view'

/** Large painted layers. They are only repainted when something changed. */
export class Landscape {
  private readonly scale = Math.min(2, RES * 1.1)
  private readonly terrain: [Phaser.GameObjects.Image, Phaser.GameObjects.Image]
  readonly grid: Phaser.GameObjects.Image
  private front = 0
  private terrainKey = ''
  private paintedCanals: BaseState['canals'] | null = null
  private canalKey = ''

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly art: Pictures,
  ) {
    this.terrain = [this.layer('terrainA', 0), this.layer('terrainB', 0)]
    this.layer('canals', 3)
    this.grid = this.layer('grid', 3.5).setVisible(false)
    this.paint('grid', paintGrid)
  }

  /** Returns true when the water level changed. */
  update(state: BaseState): boolean {
    let reach = 0
    while (hasWater(state, { x: 0, y: DAM_ROW + 1 + reach })) reach++

    // Goods move all the time, so compare only the shape of the canals.
    if (state.canals !== this.paintedCanals) {
      this.paintedCanals = state.canals
      const key = reach + state.canals.map((c) => (c ? `${c.dir}${c.inlets.join('')}` : '-')).join()
      if (key !== this.canalKey) this.paint('canals', (ctx) => paintCanals(ctx, state))
      this.canalKey = key
    }

    const key = `${state.damLevel}/${reach}`
    if (key === this.terrainKey) return false
    const first = this.terrainKey === ''
    this.terrainKey = key
    this.front = 1 - this.front
    const next = this.terrain[this.front]!
    const old = this.terrain[1 - this.front]!
    this.paint(this.front ? 'terrainB' : 'terrainA', (ctx) => paintTerrain(ctx, this.art, state.damLevel, reach))
    this.scene.tweens.killTweensOf([next, old])
    old.setDepth(0).setAlpha(1)
    next.setDepth(1).setAlpha(first ? 1 : 0)
    if (!first) this.scene.tweens.add({ targets: next, alpha: 1, duration: 800 })
    return !first
  }

  private layer(name: string, depth: number): Phaser.GameObjects.Image {
    this.scene.textures.createCanvas(name, Math.ceil(PAINT_W * this.scale), Math.ceil(PAINT_H * this.scale))
    return this.scene.add.image(-MARGIN.x, -MARGIN.top, name).setOrigin(0).setScale(1 / this.scale).setDepth(depth)
  }

  private paint(name: string, draw: (ctx: Ctx) => void): void {
    const texture = this.scene.textures.get(name) as Phaser.Textures.CanvasTexture
    const ctx = texture.getContext()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, texture.width, texture.height)
    ctx.setTransform(this.scale, 0, 0, this.scale, MARGIN.x * this.scale, MARGIN.top * this.scale)
    draw(ctx)
    texture.refresh()
  }
}
