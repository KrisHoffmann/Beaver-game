import type * as Phaser from 'phaser'
import type { ArtName } from '../art'
import { displayWidth } from './textures'
import { MAP_W } from './view'

/** Short-lived extras: splashes, hearts, floating goods. */
export class Effects {
  constructor(private readonly scene: Phaser.Scene) {}

  picture(name: ArtName, x: number, y: number, depth: number, width = displayWidth(name)): Phaser.GameObjects.Image {
    const image = this.scene.add.image(x, y, name).setDepth(depth)
    return image.setScale(width / image.width)
  }

  burst(x: number, y: number, colours: number[], count = 9, reach = 34, depth = 800): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5
      const far = reach * (0.6 + Math.random() * 0.6)
      const size = (4 + Math.random() * 6) / 32
      const dot = this.scene.add.image(x, y, 'dot').setDepth(depth).setScale(size).setTint(colours[i % colours.length]!)
      this.scene.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * far,
        y: { value: y + Math.sin(angle) * far * 0.7 - 10, ease: 'Quad.easeOut' },
        scale: 0,
        duration: 420 + Math.random() * 260,
        ease: 'Quad.easeOut',
        onComplete: () => dot.destroy(),
      })
    }
  }

  /** A picture that pops up and floats away. */
  rise(name: ArtName, x: number, y: number, width: number, height = 38): void {
    const image = this.picture(name, x, y, 850, width)
    const full = image.scale
    image.setScale(full * 0.3)
    this.scene.tweens.add({ targets: image, scale: full, duration: 180, ease: 'Back.easeOut' })
    this.scene.tweens.add({ targets: image, y: y - height, duration: 900, ease: 'Quad.easeOut' })
    this.scene.tweens.add({ targets: image, alpha: 0, delay: 600, duration: 300, onComplete: () => image.destroy() })
  }

  hearts(x: number, y: number, count = 3): void {
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(i * 130, () => this.rise('heart', x + (i - (count - 1) / 2) * 15, y, 15 + (i % 2) * 4, 34))
    }
  }

  smoke(x: number, y: number): void {
    const puff = this.scene.add.image(x, y, 'puff').setDepth(840).setScale(0.16).setAlpha(0.75)
    this.scene.tweens.add({
      targets: puff,
      x: x + 8 + Math.random() * 8,
      y: y - 36,
      scale: 0.5,
      alpha: 0,
      duration: 1700,
      onComplete: () => puff.destroy(),
    })
  }

  confetti(y: number): void {
    for (let i = 0; i < 7; i++) {
      const x = (i + 0.5) * (MAP_W / 7)
      this.scene.time.delayedCall(i * 60, () => this.burst(x, y, [0xffd64f, 0xff7d8f, 0x7ddfe6, 0xffffff, 0xb4e07b], 12, 60))
    }
  }

  /** Squash and stretch, as a reaction to a touch or a finished item. */
  bounce(target: Phaser.GameObjects.Image | Phaser.GameObjects.Container, strength = 0.1): void {
    if (this.scene.tweens.isTweening(target)) return
    const { scaleX, scaleY } = target
    this.scene.tweens.add({
      targets: target,
      scaleX: scaleX * (1 + strength),
      scaleY: scaleY * (1 - strength),
      duration: 85,
      yoyo: true,
      ease: 'Sine.easeInOut',
      onComplete: () => target.setScale(scaleX, scaleY),
    })
  }
}
