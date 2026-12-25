import type * as Phaser from 'phaser'
import type { ArtName } from '../art'
import type { BaseState } from '../sim/base'
import { COLS, DAM_ROW } from '../sim/map'
import { sfx } from '../sfx'
import type { Effects } from './Effects'
import { wallTop } from './paintDam'
import { DAM_FOOT, TILE, type Point } from './view'

const SIZE = 0.62

/** The repair beaver, put together from separate parts that move around their joints. */
export class Beaver {
  readonly body: Phaser.GameObjects.Container
  private readonly tail: Phaser.GameObjects.Image
  private readonly torso: Phaser.GameObjects.Image
  private readonly head: Phaser.GameObjects.Image
  private readonly arm: Phaser.GameObjects.Image
  private readonly restingArm: Phaser.GameObjects.Image
  private readonly shadow: Phaser.GameObjects.Image
  private facing = 1
  private lastX = 0
  private happyUntil = 0
  private lastSwing = 0

  constructor(
    scene: Phaser.Scene,
    private readonly effects: Effects,
  ) {
    // Joints are in the coordinates of the 100 x 104 artwork; the feet are at (50, 100).
    const part = (name: ArtName, jointX: number, jointY: number) => {
      const image = scene.add.image(jointX - 50, jointY - 100, name).setOrigin(jointX / 100, jointY / 104)
      return image.setScale(100 / image.width)
    }
    this.shadow = scene.add.image(0, 0, 'puff').setTint(0x1d3a18).setAlpha(0.45).setScale(1.25, 0.32)
    this.tail = part('beaverTail', 36, 84)
    this.torso = part('beaverBody', 50, 98)
    this.head = part('beaverHead', 50, 58)
    this.arm = part('beaverArm', 72, 71)
    this.restingArm = part('beaverRestingArm', 72, 66)
    this.body = scene.add.container(0, 0, [this.shadow, this.tail, this.torso, this.restingArm, this.arm, this.head])
    this.body.setScale(SIZE)
  }

  /** Feet: on top of the wall while repairing, beside the hut at home. */
  feet(state: BaseState): Point {
    const { beaver, damLevel } = state
    const down = beaver.y - DAM_ROW
    const wall = wallTop(damLevel) + 9
    return { x: (beaver.x + 0.5) * TILE + down * 42, y: wall + (DAM_FOOT + 42 - wall) * down }
  }

  cheer(time: number): void {
    this.happyUntil = time + 1500
    this.effects.hearts(this.body.x, this.body.y - 62)
  }

  isAt(point: Point): boolean {
    return Math.abs(point.x - this.body.x) < 26 && point.y < this.body.y + 6 && point.y > this.body.y - 66
  }

  update(state: BaseState, time: number): void {
    const { x, y } = this.feet(state)
    const { beaver, leaks } = state
    const working = beaver.y === DAM_ROW && leaks.some((l) => l.x === beaver.x)
    const walking = Math.abs(x - this.lastX) > 0.01
    if (walking) this.facing = x > this.lastX ? 1 : -1
    // At the ends of the dam, face inwards so the hammer stays on screen.
    if (working && beaver.x < 1) this.facing = 1
    if (working && beaver.x > COLS - 2) this.facing = -1
    this.lastX = x

    const happy = time < this.happyUntil
    const step = walking ? Math.sin(time / 75) : 0
    const hop = happy ? Math.abs(Math.sin(time / 130)) * 16 : Math.abs(step) * 6
    const breathe = Math.sin(time / 520)
    this.body.setPosition(x, y).setDepth(y + 2).setScale(SIZE * this.facing, SIZE)

    this.torso.y = -2 - hop
    this.torso.rotation = step * 0.06
    this.head.y = -42 - hop + breathe * 0.9
    this.head.rotation = walking ? -step * 0.07 : Math.sin(time / 1300) * 0.045
    this.tail.y = -16 - hop
    const slap = !walking && !working && time % 3600 < 420 ? Math.abs(Math.sin((time % 3600) / 67)) * 0.5 : 0
    this.tail.rotation = slap + step * 0.12
    this.shadow.setScale(1.25 - hop * 0.02, 0.32)

    this.arm.setVisible(working)
    this.restingArm.setVisible(!working).setY(-34 - hop)
    if (working) {
      const swing = (time % 420) / 420
      this.arm.y = -29
      this.arm.rotation = swing < 0.6 ? -0.5 + swing * 0.5 : -0.2 + Math.sin(((swing - 0.6) / 0.4) * Math.PI) * 1.05
      if (swing > 0.78 && time - this.lastSwing > 300) {
        this.lastSwing = time
        sfx.hammer()
        this.effects.burst(x + 25 * this.facing, y - 6, [0xf3cf97, 0xc98b4a], 4, 16)
      }
    }
    const shut = happy || time % 4300 < 130
    this.head.setTexture(shut ? 'beaverHeadShut' : 'beaverHead')
  }
}
