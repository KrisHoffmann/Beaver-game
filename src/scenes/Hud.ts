import * as Phaser from 'phaser'
import { BALANCE } from '../sim/balance'
import { canRaiseDam, damCost, hutCost, type BaseState } from '../sim/base'
import { ROWS } from '../sim/map'
import { MAP_Y, RES, TILE, WIDTH, drawGoods, type G } from './view'

export type Tool = 'dig' | 'remove'
type Style = 'plain' | 'active' | 'ready' | 'off'

const COLOURS: Record<Style, [face: number, edge: number]> = {
  plain: [0xfff1cf, 0xc79f63],
  active: [0x7fcdea, 0x3d8fb0],
  ready: [0xffc83d, 0xc98a14],
  off: [0xe3d3ae, 0xbfa877],
}
const BUTTON_Y = 736
const BUTTON_H = 74

export const textStyle = (size: number) => ({
  fontFamily: 'Fredoka, system-ui, sans-serif',
  fontStyle: '600',
  fontSize: `${size}px`,
  color: '#3b2a1e',
})

interface Button {
  x: number
  width: number
  label: Phaser.GameObjects.Text
}

export class Hud {
  private readonly art: G
  private readonly planks: Phaser.GameObjects.Text
  private readonly logs: Phaser.GameObjects.Text
  private readonly hint: Phaser.GameObjects.Text
  private readonly buttons: Record<'dig' | 'remove' | 'dam' | 'hut', Button>
  private readonly reset: Phaser.GameObjects.Text
  private resetAskedAt = -Infinity

  constructor(
    private readonly scene: Phaser.Scene,
    on: { tool: (tool: Tool) => void; dam: () => void; hut: () => void; reset: () => void },
  ) {
    this.art = scene.add.graphics().setDepth(10)
    this.planks = this.text(48, 24, 17)
    this.logs = this.text(146, 24, 17)
    this.hint = this.text(14, 64, 15).setWordWrapWidth(362).setLineSpacing(-2)
    this.reset = this.text(WIDTH - 14, 24, 13).setOrigin(1, 0.5).setPadding(12, 14, 0, 14).setInteractive()
    this.reset.on('pointerdown', () => {
      const sure = scene.time.now - this.resetAskedAt < 3000
      this.resetAskedAt = sure ? -Infinity : scene.time.now
      if (sure) on.reset()
    })
    this.buttons = {
      dig: this.button(8, 66, () => on.tool('dig')),
      remove: this.button(80, 78, () => on.tool('remove')),
      dam: this.button(164, 110, on.dam),
      hut: this.button(280, 102, on.hut),
    }
  }

  update(state: BaseState, tool: Tool, hint: string): void {
    const g = this.art.clear()
    const footer = MAP_Y + ROWS * TILE
    g.fillStyle(0xf7e3b5).fillRect(0, 0, WIDTH, MAP_Y).fillRect(0, footer, WIDTH, 200)
    g.fillStyle(0xb98149).fillRect(0, MAP_Y - 5, WIDTH, 5).fillRect(0, footer, WIDTH, 5)
    for (const x of [8, 106]) g.fillStyle(0xfff8e6).fillRoundedRect(x, 8, 92, 32, 16)
    drawGoods(g, 'plank', 28, 24)
    drawGoods(g, 'log', 126, 24)

    const cap = BALANCE.storageCap
    this.planks.setText(`${state.planks}/${cap}`)
    this.logs.setText(`${state.logs}/${cap}`)
    this.hint.setText(hint)
    this.reset.setText(this.scene.time.now - this.resetAskedAt < 3000 ? 'Tap again to erase' : 'New game')

    this.paint('dig', 'Dig', tool === 'dig' ? 'active' : 'plain')
    this.paint('remove', 'Remove', tool === 'remove' ? 'active' : 'plain')
    const dam = damCost(state)
    const damPrice = dam && `${dam.planks} planks${dam.logs ? `\n${dam.logs} logs` : ''}`
    this.paint('dam', damPrice ? `Raise dam\n${damPrice}` : 'Dam\ncomplete', canRaiseDam(state) ? 'ready' : 'off')
    const hut = hutCost(state)
    this.paint(
      'hut',
      hut === null ? 'Beaver\ntop level' : `Train beaver\n${hut} planks`,
      hut !== null && state.planks >= hut ? 'ready' : 'off',
    )
  }

  private paint(key: keyof Hud['buttons'], text: string, style: Style): void {
    const { x, width, label } = this.buttons[key]
    const [face, edge] = COLOURS[style]
    this.art.fillStyle(edge).fillRoundedRect(x, BUTTON_Y + 5, width, BUTTON_H, 16)
    this.art.fillStyle(face).fillRoundedRect(x, BUTTON_Y, width, BUTTON_H, 16)
    label.setText(text)
  }

  private text(x: number, y: number, size: number): Phaser.GameObjects.Text {
    return this.scene.add.text(x, y, '', textStyle(size)).setOrigin(0, 0.5).setResolution(RES).setDepth(11)
  }

  private button(x: number, width: number, onTap: () => void): Button {
    const middle = BUTTON_Y + BUTTON_H / 2
    this.scene.add.zone(x + width / 2, middle, width, BUTTON_H).setInteractive().on('pointerdown', onTap)
    return { x, width, label: this.text(x + width / 2, middle, 14).setOrigin(0.5).setAlign('center') }
  }
}
