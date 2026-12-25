import type * as Phaser from 'phaser'
import { otterHere, type BaseState } from '../sim/base'
import type { Effects } from './Effects'
import { wallTop } from './paintDam'
import { displayWidth } from './textures'
import { MAP_W, type Point } from './view'

/** The otter drifts around the pond on its back. */
export class Otter {
  private readonly image: Phaser.GameObjects.Image
  private readonly size: number
  private x = -90
  private direction = 1
  private spinUntil = 0
  private happyUntil = 0

  constructor(
    scene: Phaser.Scene,
    private readonly effects: Effects,
  ) {
    this.image = scene.add.image(-90, 0, 'otterFloat').setVisible(false)
    this.size = displayWidth('otterFloat') / this.image.width
  }

  /** Skip the entrance when it already lived here. */
  settle(): void {
    this.x = MAP_W * 0.55
  }

  /** Back out of sight, so it can make its entrance again. */
  leave(): void {
    this.x = -90
    this.direction = 1
  }

  cheer(time: number): void {
    this.happyUntil = time + 1600
    this.spinUntil = time + 700
    this.effects.hearts(this.image.x, this.image.y - 28)
    this.effects.burst(this.image.x, this.image.y + 8, [0xffffff, 0x9be8f0], 10, 40)
  }

  isAt(point: Point): boolean {
    return this.image.visible && Math.abs(point.x - this.image.x) < 46 && Math.abs(point.y - this.image.y) < 26
  }

  update(state: BaseState, time: number, delta: number): void {
    this.image.setVisible(otterHere(state))
    if (!this.image.visible) return
    const speed = this.x < 40 && this.direction > 0 ? 85 : 11 + 2 * state.hearts.otter
    this.x += (this.direction * speed * Math.min(delta, 50)) / 1000
    if (this.x > MAP_W - 62) this.direction = -1
    if (this.x < 62 && this.direction < 0) this.direction = 1

    const y = wallTop(state.damLevel) - 32 + Math.sin(time / 800) * 2.5 + Math.sin(this.x / 40) * 5
    const spin = time < this.spinUntil ? Math.sin(((this.spinUntil - time) / 700) * Math.PI) * 0.5 : 0
    this.image
      .setPosition(this.x, y)
      .setDepth(120)
      .setScale(this.size * this.direction, this.size)
      .setRotation(Math.sin(time / 950) * 0.05 + spin)
      .setTexture(time < this.happyUntil || time % 5200 < 700 ? 'otterFloatShut' : 'otterFloat')
  }
}
