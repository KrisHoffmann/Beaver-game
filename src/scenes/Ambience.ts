import type * as Phaser from 'phaser'
import type { Effects } from './Effects'
import { DAM_FOOT, MAP_W } from './view'

/** Quiet life in the background: butterflies and passing cloud shadows. */
export class Ambience {
  private readonly butterflies: { image: Phaser.GameObjects.Image; seed: number; size: number }[]
  private readonly clouds: Phaser.GameObjects.Image[]

  constructor(scene: Phaser.Scene, effects: Effects) {
    this.butterflies = [0xffe066, 0xff9ec0, 0xa8e4ff].map((tint, seed) => {
      const image = effects.picture('butterfly', 0, 0, 760).setTint(tint)
      return { image, seed, size: image.scale }
    })
    this.clouds = [0, 1, 2, 3].map((i) =>
      scene.add.image(0, 0, 'puff').setTint(0x1b4a5a).setAlpha(0.13).setDepth(750).setScale(5 + (i % 2) * 2, 2.6 + (i % 2)),
    )
  }

  update(time: number): void {
    for (const { image, seed, size } of this.butterflies) {
      const t = time / 5200 + seed * 2.1
      image.setPosition(
        MAP_W / 2 + Math.sin(t * 1.3 + seed) * 150 + Math.sin(time / 330 + seed) * 4,
        DAM_FOOT + 150 + Math.sin(t * 0.9 + seed * 3) * 105 + Math.cos(time / 210 + seed) * 5,
      )
      image.setScale(size * (0.35 + 0.65 * Math.abs(Math.sin(time / 85 + seed))), size)
    }
    this.clouds.forEach((cloud, i) => {
      const pair = Math.floor(i / 2)
      const x = ((time / 62 + pair * 460) % 1050) - 330
      cloud.setPosition(x + (i % 2) * 120, 150 + pair * 280 + (i % 2) * 24)
    })
  }
}
