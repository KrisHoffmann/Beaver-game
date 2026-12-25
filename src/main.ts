import '@fontsource/fredoka/latin-600.css'
import * as Phaser from 'phaser'
import { BaseScene } from './scenes/BaseScene'
import { renderArt } from './scenes/textures'
import { RES, TILE } from './scenes/view'

const stage = document.getElementById('stage')!
const size = () => ({ width: Math.round(stage.clientWidth * RES), height: Math.round(stage.clientHeight * RES) })
const zoom = Math.min(1.5, stage.clientWidth / (8 * TILE))

const art = await renderArt(RES * zoom)
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#2f7a4c',
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / RES, ...size() },
  scene: new BaseScene(art),
})

new ResizeObserver(() => {
  const { width, height } = size()
  if (width > 0 && height > 0 && game.isBooted) game.scale.resize(width, height)
}).observe(stage)
