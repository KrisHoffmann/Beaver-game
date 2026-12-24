import * as Phaser from 'phaser'
import { advance } from '../sim/advance'
import { BALANCE } from '../sim/balance'
import { canRaiseDam, damCost, newBase, raiseDam, type BaseState } from '../sim/base'
import { drawCanal, extendPath, removeCanal } from '../sim/canals'
import { COLS, ROWS, type Tile } from '../sim/map'
import { MAP_X, MAP_Y, TILE, drawMap, drawPath } from './drawMap'

type Tool = 'dig' | 'remove'
const FONT = { fontFamily: 'system-ui, sans-serif', fontSize: '16px', color: '#16323a' }
const NAMES = { trees: 'Trees', sawmill: 'Sawmill', storage: 'Storage' }

export class BaseScene extends Phaser.Scene {
  private base: BaseState = newBase(Date.now())
  private tool: Tool = 'dig'
  private path: Tile[] = []
  private map!: Phaser.GameObjects.Graphics
  private preview!: Phaser.GameObjects.Graphics
  private stock!: Phaser.GameObjects.Text
  private hint!: Phaser.GameObjects.Text
  private damLabel!: Phaser.GameObjects.Text
  private damButton!: Phaser.GameObjects.Rectangle
  private toolButtons!: Record<Tool, Phaser.GameObjects.Rectangle>

  constructor() {
    super('base')
  }

  create() {
    this.map = this.add.graphics()
    for (const { kind, tile } of this.base.buildings) {
      const x = MAP_X + (tile.x + 0.5) * TILE
      const y = MAP_Y + (tile.y + 1) * TILE
      const style = { ...FONT, fontSize: '11px', color: '#ffffff', backgroundColor: '#16323acc', padding: { x: 3, y: 1 } }
      this.add.text(x, y, NAMES[kind], style).setOrigin(0.5, 0.5).setResolution(2).setDepth(1)
    }
    this.preview = this.add.graphics()

    this.add.rectangle(0, 0, 390, MAP_Y, 0xf4ead0).setOrigin(0)
    this.stock = this.add.text(14, 12, '', { ...FONT, fontStyle: 'bold' }).setResolution(2)
    this.hint = this.add.text(14, 38, '', { ...FONT, fontSize: '15px', wordWrap: { width: 362 } }).setResolution(2)

    this.add.rectangle(0, MAP_Y + ROWS * TILE, 390, 140, 0xf4ead0).setOrigin(0)
    this.toolButtons = {
      dig: this.button(52, 88, 'Dig', () => (this.tool = 'dig')).box,
      remove: this.button(146, 88, 'Remove', () => (this.tool = 'remove')).box,
    }
    const dam = this.button(291, 182, '', () => (this.base = raiseDam(this.base)))
    this.damButton = dam.box
    this.damLabel = dam.label

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.touch(p))
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && this.touch(p))
    this.input.on('pointerup', () => this.finish())
    this.input.on('pointerupoutside', () => this.finish())
  }

  update(time: number) {
    this.base = advance(this.base, Date.now())
    drawMap(this.map, this.base, time)
    drawPath(this.preview, this.path)

    const { planks, logs, damLevel } = this.base
    const cap = BALANCE.storageCap
    this.stock.setText(`Planks ${planks}/${cap}    Logs ${logs}/${cap}    Dam ${damLevel}`)
    this.hint.setText(this.hintText())

    const cost = damCost(this.base)
    const price = cost && [`${cost.planks} planks`, cost.logs ? `${cost.logs} logs` : ''].filter(Boolean).join(', ')
    this.damLabel.setText(price ? `Raise dam\n${price}` : 'Dam complete')
    this.damButton.setFillStyle(canRaiseDam(this.base) ? 0xf2c14e : 0xd8ccb0)
    for (const tool of ['dig', 'remove'] as const) {
      this.toolButtons[tool].setFillStyle(this.tool === tool ? 0x7cc4de : 0xd8ccb0)
    }
  }

  private button(x: number, width: number, text: string, onTap: () => void) {
    const box = this.add.rectangle(x, 780, width, 72, 0xd8ccb0).setInteractive().on('pointerdown', onTap)
    const label = this.add.text(x, 780, text, { ...FONT, align: 'center' }).setOrigin(0.5).setResolution(2)
    return { box, label }
  }

  private touch(pointer: Phaser.Input.Pointer) {
    const tile = {
      x: Math.floor((pointer.x - MAP_X) / TILE),
      y: Math.floor((pointer.y - MAP_Y) / TILE),
    }
    if (tile.x < 0 || tile.x >= COLS || tile.y < 0 || tile.y >= ROWS) return
    if (this.tool === 'remove') this.base = removeCanal(this.base, tile)
    else this.path = extendPath(this.path, tile)
  }

  private finish() {
    this.base = drawCanal(this.base, this.path)
    this.path = []
  }

  private hintText(): string {
    const { base } = this
    if (this.tool === 'remove') return 'Tap or drag over canals to remove them.'
    if (canRaiseDam(base)) return 'You can raise the dam! Water will reach further.'
    if (base.damLevel === 1 && base.planks === 0) {
      const sawing = base.buildings.some((b) => b.kind === 'sawmill' && b.input + b.output + b.work > 0)
      return sawing
        ? 'Now drag from the sawmill to the storage.'
        : 'Drag from the top trees to the sawmill below to dig a canal.'
    }
    if (base.damLevel === 2 && base.logs === 0) return 'More trees have water now. Send some logs straight to storage.'
    if (!damCost(base)) return 'The whole valley has water. Try to improve your layout!'
    return 'Collect enough to raise the dam.'
  }
}
