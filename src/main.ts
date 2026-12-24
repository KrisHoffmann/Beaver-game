import * as Phaser from 'phaser'
import { BaseScene } from './scenes/BaseScene'

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#16323a',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 390, height: 844 },
  scene: [BaseScene],
})
