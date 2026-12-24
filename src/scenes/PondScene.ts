import * as Phaser from 'phaser'
import { advance, newPond, upgradeCost, upgradeDam, woodCap, type PondState } from '../sim/pond'

const WIDTH = 390
const DAM_BASE_Y = 700

/** Placeholder scene: proves the loop gather > upgrade > water rises. No real art or saving yet. */
export class PondScene extends Phaser.Scene {
  private pond: PondState = newPond(Date.now())
  private water!: Phaser.GameObjects.Rectangle
  private dam!: Phaser.GameObjects.Rectangle
  private woodText!: Phaser.GameObjects.Text
  private buttonText!: Phaser.GameObjects.Text

  constructor() {
    super('pond')
  }

  create() {
    this.add.rectangle(0, 0, WIDTH, 844, 0x9cc5a1).setOrigin(0)
    this.water = this.add.rectangle(0, DAM_BASE_Y, 270, 40, 0x3a8fb7).setOrigin(0, 1)
    this.dam = this.add.rectangle(270, DAM_BASE_Y, 50, 60, 0x7a4e2d).setOrigin(0, 1)
    this.add.rectangle(0, DAM_BASE_Y, WIDTH, 144, 0x5b7f4b).setOrigin(0)

    const style = { fontFamily: 'system-ui, sans-serif', fontSize: '22px', color: '#16323a' }
    this.woodText = this.add.text(20, 60, '', style)

    const button = this.add.rectangle(WIDTH / 2, 770, 330, 64, 0xf2c14e).setInteractive()
    this.buttonText = this.add.text(WIDTH / 2, 770, '', style).setOrigin(0.5)
    button.on('pointerdown', () => {
      this.pond = upgradeDam(advance(this.pond, Date.now()))
    })
  }

  update() {
    this.pond = advance(this.pond, Date.now())
    const { wood, damLevel } = this.pond
    const cost = upgradeCost(this.pond)
    this.woodText.setText(`Wood ${Math.floor(wood)} / ${woodCap(this.pond)}\nDam level ${damLevel}`)
    this.buttonText.setText(cost === null ? 'Dam complete' : `Raise dam (${cost} wood)`)
    this.buttonText.setAlpha(cost !== null && wood >= cost ? 1 : 0.45)
    this.dam.setDisplaySize(50, 40 + damLevel * 45)
    this.water.setDisplaySize(270, 20 + damLevel * 45)
  }
}
