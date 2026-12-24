import * as Phaser from 'phaser'
import { advance } from '../sim/advance'
import { hasWater, newBase, raiseDam, upgradeHut, type BaseState } from '../sim/base'
import { completePath, drawCanal, extendPath, removeCanal } from '../sim/canals'
import { COLS, DAM_ROW, ROWS, type Tile } from '../sim/map'
import { loadGame, saveGame } from '../storage'
import { Hud, type Tool } from './Hud'
import { drawBeaver, type Mood } from './drawBeaver'
import { drawBuildings, drawPath, drawSigns } from './drawBuildings'
import { damTop, drawGround } from './drawGround'
import { drawWater } from './drawWater'
import { hintFor } from './hint'
import { HEIGHT, MAP_X, MAP_Y, RES, TILE, WIDTH, centre, type G } from './view'

const SAVE_EVERY_MS = 5000
const MESSAGE_MS = 6000

const freshBase = () => newBase(Date.now(), Math.floor(Math.random() * 2 ** 31))

export class BaseScene extends Phaser.Scene {
  private base!: BaseState
  private tool: Tool = 'dig'
  private path: Tile[] = []
  private ground!: G
  private live!: G
  private hud!: Hud
  private groundKey = ''
  private facing: 1 | -1 = 1
  private happyUntil = 0
  private message = { text: '', until: 0 }

  constructor() {
    super('base')
  }

  create() {
    this.cameras.main.setZoom(RES).centerOn(WIDTH / 2, HEIGHT / 2)
    this.ground = this.add.graphics()
    this.live = this.add.graphics()
    this.hud = new Hud(this, {
      tool: (tool) => (this.tool = tool),
      dam: () => this.change(raiseDam(this.base)),
      hut: () => this.change(upgradeHut(this.base)),
      reset: () => this.change(freshBase()),
    })
    this.restore()

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.touch(p, true))
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && this.touch(p, false))
    this.input.on('pointerup', () => this.finish())
    this.input.on('pointerupoutside', () => this.finish())
    this.time.addEvent({ delay: SAVE_EVERY_MS, loop: true, callback: () => saveGame(this.base) })
    // Phones often close a page without warning, so save as soon as it is hidden.
    document.addEventListener('visibilitychange', () => document.hidden && saveGame(this.base))
    window.addEventListener('pagehide', () => saveGame(this.base))
  }

  update(time: number) {
    const before = this.base
    this.base = advance(before, Date.now())
    if (before.beaver.x !== this.base.beaver.x) this.facing = this.base.beaver.x > before.beaver.x ? 1 : -1
    if (before.leaks.length > this.base.leaks.length) this.happyUntil = time + 1200

    const key = `${this.base.damLevel}/${this.reach()}`
    if (key !== this.groundKey) drawGround(this.ground, this.base)
    this.groundKey = key

    const g = this.live.clear()
    drawWater(g, this.base, time)
    drawBuildings(g, this.base, time)
    this.drawRepairBeaver(g, time)
    drawPath(g, this.path)
    drawSigns(g, this.base, this.path.length > 0, time)
    this.hud.update(this.base, this.tool, time < this.message.until ? this.message.text : hintFor(this.base, this.tool))
  }

  private restore() {
    const now = Date.now()
    const saved = loadGame(now)
    this.base = saved ? advance(saved, now) : freshBase()
    if (!saved || now - saved.updatedAt < 60_000) return
    const planks = this.base.planks - saved.planks
    const logs = this.base.logs - saved.logs
    const text =
      planks + logs > 0
        ? `Welcome back! Your beavers brought in ${planks} planks and ${logs} logs.`
        : 'Welcome back! Your beaver kept an eye on the dam.'
    this.message = { text, until: this.time.now + MESSAGE_MS }
  }

  private change(next: BaseState) {
    if (next === this.base) return
    this.base = next
    saveGame(next)
  }

  /** Number of rows that have water; the ground is redrawn when it changes. */
  private reach(): number {
    let rows = 0
    while (hasWater(this.base, { x: 0, y: DAM_ROW + 1 + rows })) rows++
    return rows
  }

  /** Standing on the dam wall while repairing, in front of the hut at home. */
  private beaverFeet(): Tile {
    const { beaver } = this.base
    const x = centre({ x: beaver.x, y: 0 }).x
    const home = centre({ x: 0, y: DAM_ROW + 1 }).y + 26
    const wall = damTop(this.base) + 8
    return { x: x + (beaver.y - DAM_ROW) * 26, y: wall + (home - wall) * (beaver.y - DAM_ROW) }
  }

  private drawRepairBeaver(g: G, time: number) {
    const { beaver, leaks } = this.base
    const working = beaver.y === DAM_ROW && leaks.some((l) => l.x === beaver.x)
    const home = beaver.y === DAM_ROW + 1 && leaks.length === 0
    const mood: Mood = working ? 'work' : home ? 'rest' : 'walk'
    const { x, y } = this.beaverFeet()
    // At the ends of the dam, face inwards so the hammer stays on screen.
    const facing = beaver.x < 0.5 ? 1 : beaver.x > COLS - 1.5 ? -1 : this.facing
    drawBeaver(g, x, y, mood, facing, time, time < this.happyUntil)
  }

  private touch(pointer: Phaser.Input.Pointer, first: boolean) {
    const at = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2
    const feet = this.beaverFeet()
    if (first && Math.abs(at.x - feet.x) < 22 && at.y < feet.y + 6 && at.y > feet.y - 44) {
      this.happyUntil = this.time.now + 1200
      return
    }
    const tile = { x: Math.floor((at.x - MAP_X) / TILE), y: Math.floor((at.y - MAP_Y) / TILE) }
    if (tile.x < 0 || tile.x >= COLS || tile.y < 0 || tile.y >= ROWS) return
    if (this.tool === 'remove') this.change(removeCanal(this.base, tile))
    else if (first || this.path.length > 0) this.path = extendPath(this.path, tile)
  }

  private finish() {
    if (this.path.length > 0) this.change(drawCanal(this.base, completePath(this.base, this.path)))
    this.path = []
  }
}
