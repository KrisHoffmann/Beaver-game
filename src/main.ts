import '@fontsource/fredoka/latin-600.css'
import * as Phaser from 'phaser'
import { BaseScene } from './scenes/BaseScene'
import { HEIGHT, RES, WIDTH } from './scenes/view'

// Canvas text needs the font to be loaded first; without it, the system font is used.
await document.fonts.load('600 16px Fredoka').catch(() => [])

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#f7e3b5',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: WIDTH * RES, height: HEIGHT * RES },
  scene: [BaseScene],
})
