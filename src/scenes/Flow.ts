import type * as Phaser from 'phaser'
import { canalSpeed, hasWater, type BaseState } from '../sim/base'
import { DAM_ROW, HUT_TILE, opposite, tileAt } from '../sim/map'
import type { Effects } from './Effects'
import { inflows } from './paintCanals'
import { wallTop } from './paintDam'
import { displayWidth } from './textures'
import { DAM_FOOT, MAP_W, TILE, flowPoint } from './view'

/** Everything that flows: glints on the water, goods in the canals and leaks. */
export class Flow {
  private readonly canals: Phaser.GameObjects.Graphics
  private readonly pond: Phaser.GameObjects.Graphics
  private readonly leaks: Phaser.GameObjects.Graphics
  private readonly items: (Phaser.GameObjects.Image | undefined)[] = []
  private nextFish = 4000

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly effects: Effects,
  ) {
    this.pond = scene.add.graphics().setDepth(2)
    this.canals = scene.add.graphics().setDepth(4)
    this.leaks = scene.add.graphics().setDepth((HUT_TILE.y - 0.4) * TILE)
  }

  update(state: BaseState, time: number): void {
    this.drawPond(state, time)
    this.drawCanals(state, time)
    this.drawLeaks(state, time)
  }

  private drawPond(state: BaseState, time: number): void {
    const g = this.pond.clear()
    const top = (DAM_ROW - state.damLevel) * TILE + 34
    const height = wallTop(state.damLevel) - top - 8
    for (let i = 0; i < 6 + state.damLevel * 4; i++) {
      const life = (time / 3600 + i * 0.37) % 1
      const x = 16 + ((i * 97) % (MAP_W - 70)) + life * 14
      const y = top + ((i * 53) % 100) * 0.01 * height
      const width = (10 + ((i * 31) % 18)) * Math.sin(life * Math.PI)
      g.lineStyle(2.6, 0xffffff, 0.55 * Math.sin(life * Math.PI)).lineBetween(x - width / 2, y, x + width / 2, y)
    }
    if (time > this.nextFish && state.damLevel > 1) {
      this.nextFish = time + 6000 + Math.random() * 6000
      this.jumpingFish(40 + Math.random() * (MAP_W - 80), top + 14)
    }
  }

  private jumpingFish(x: number, y: number): void {
    const fish = this.effects.picture('fish', x, y, 100, 20).setFlipX(true).setRotation(-0.8)
    this.effects.burst(x, y, [0xffffff, 0x9be8f0], 6, 16, 101)
    this.scene.tweens.add({ targets: fish, x: x + 34, rotation: 0.9, duration: 720 })
    this.scene.tweens.add({
      targets: fish,
      y: y - 26,
      duration: 360,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.effects.burst(x + 34, y, [0xffffff, 0x9be8f0], 8, 20, 101)
        fish.destroy()
      },
    })
  }

  private drawCanals(state: BaseState, time: number): void {
    const g = this.canals.clear()
    const travel = (time / 1000) * canalSpeed(state)
    state.canals.forEach((canal, index) => {
      const tile = tileAt(index)
      if (!canal?.item) this.items[index]?.setVisible(false)
      if (!canal) return
      const wet = hasWater(state, tile)
      const from = inflows(state, tile, canal)[0] ?? opposite(canal.dir)
      for (const phase of wet ? [0, 0.5] : []) {
        const t = (travel + phase) % 1
        const a = flowPoint(tile, from, canal.dir, t)
        const b = flowPoint(tile, from, canal.dir, Math.min(1, t + 0.2))
        const side = phase ? 5 : -5
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
        const [nx, ny] = [(-(b.y - a.y) / length) * side, ((b.x - a.x) / length) * side]
        g.lineStyle(2.6, 0xffffff, 0.7 * Math.sin(t * Math.PI)).lineBetween(a.x + nx, a.y + ny, b.x + nx, b.y + ny)
      }
      if (!canal.item) return
      const { kind, progress } = canal.item
      const at = flowPoint(tile, canal.item.from, canal.dir, progress)
      const image = (this.items[index] ??= this.effects.picture(kind, 0, 0, 6))
      const bob = wet ? Math.sin(time / 240 + index) : 0
      image.setTexture(kind).setScale(displayWidth(kind) / image.width).setVisible(true)
      image.setPosition(at.x, at.y - 2 + bob * 1.4).setRotation(bob * 0.09)
    })
  }

  private drawLeaks(state: BaseState, time: number): void {
    const g = this.leaks.clear()
    for (const leak of state.leaks) {
      const x = (leak.x + 0.5) * TILE
      const y = wallTop(state.damLevel) + 19
      const ground = DAM_FOOT + 11
      const wobble = Math.sin(time / 120) * 2
      g.fillStyle(0x2a7fa3, 0.55).fillEllipse(x, ground + 2, 62 + wobble * 2, 21)
      g.fillStyle(0x5fcbe0, 0.95).fillEllipse(x, ground, 52 + wobble * 2, 16)
      g.fillStyle(0x2d1a0e).fillEllipse(x, y, 27, 16)
      g.fillStyle(0x46b8d6).fillPoints(
        [{ x: x - 9, y }, { x: x + 9, y }, { x: x + 18 + wobble, y: ground }, { x: x - 18 + wobble, y: ground }] as Phaser.Math.Vector2[],
        true,
      )
      g.fillStyle(0xb9f1f7).fillPoints(
        [{ x: x - 4, y }, { x: x + 1, y }, { x: x + 3 + wobble, y: ground }, { x: x - 9 + wobble, y: ground }] as Phaser.Math.Vector2[],
        true,
      )
      for (let i = 0; i < 8; i++) {
        const t = (time / 520 + i / 8) % 1
        g.fillStyle(0xffffff, 1 - t).fillCircle(x + (i - 3.5) * 9 * t, ground - Math.sin(t * Math.PI) * 17, 3 - t * 1.4)
      }
    }
  }
}
