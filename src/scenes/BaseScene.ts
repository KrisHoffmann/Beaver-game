import * as Phaser from 'phaser'
import { sfx, unlockSound } from '../sfx'
import { advance } from '../sim/advance'
import { newBase, otterHere, raiseDam, upgradeHut, type BaseState } from '../sim/base'
import { completePath, drawCanal, extendPath, removeCanal } from '../sim/canals'
import { NOTHING_EARNED, earned } from './welcome'
import type { Animal, Dish } from '../sim/goods'
import { buildKitchen, collectDish, cook, feed } from '../sim/kitchen'
import { COLS, DAM_ROW, ROWS, buildingAt, type BuildingKind, type Tile } from '../sim/map'
import { loadGame, saveGame } from '../storage'
import { Ui, type Tool } from '../ui/Ui'
import { hintFor } from '../ui/hint'
import type { Sheet } from '../ui/sheets'
import { Ambience } from './Ambience'
import { Beaver } from './Beaver'
import { Buildings } from './Buildings'
import { Effects } from './Effects'
import { Flow } from './Flow'
import { Landscape } from './Landscape'
import { Otter } from './Otter'
import { wallTop } from './paintDam'
import type { Pictures } from './paintTerrain'
import { addTextures } from './textures'
import { RES, TILE, centre, type Point } from './view'

const SAVE_EVERY_MS = 5000
const SHEETS: Partial<Record<BuildingKind, Sheet>> = { kitchen: 'kitchen', hut: 'beaver', otter: 'otter', storage: 'barn' }
const freshBase = () => newBase(Date.now(), Math.floor(Math.random() * 2 ** 31))

export class BaseScene extends Phaser.Scene {
  private base!: BaseState
  private tool: Tool = 'dig'
  private path: Tile[] = []
  private start: Point | null = null
  private landscape!: Landscape
  private flow!: Flow
  private buildings!: Buildings
  private beaver!: Beaver
  private otter!: Otter
  private ambience!: Ambience
  private effects!: Effects
  private trail!: Phaser.GameObjects.Graphics
  private ui!: Ui

  constructor(private readonly art: Pictures) {
    super('base')
  }

  create() {
    addTextures(this.textures, this.art)
    this.effects = new Effects(this)
    this.ui = new Ui(document.getElementById('stage')!, (action) => this.act(action))
    this.restore()
    this.landscape = new Landscape(this, this.art)
    this.flow = new Flow(this, this.effects)
    this.buildings = new Buildings(this, this.effects, this.base)
    this.beaver = new Beaver(this, this.effects)
    this.otter = new Otter(this, this.effects)
    if (this.base.otterMet) this.otter.settle()
    this.ambience = new Ambience(this, this.effects)
    this.trail = this.add.graphics().setDepth(690)

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p))
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && this.drag(p))
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.release(p))
    this.input.on('pointerupoutside', () => this.stop())
    this.time.addEvent({ delay: SAVE_EVERY_MS, loop: true, callback: () => saveGame(this.base) })
    // Phones often close a page without warning, so save as soon as it is hidden.
    document.addEventListener('visibilitychange', () => document.hidden && saveGame(this.base))
    window.addEventListener('pagehide', () => saveGame(this.base))
    this.scale.on('resize', () => this.frame())
    this.frame()
  }

  update(time: number, delta: number) {
    const before = this.base
    this.base = advance(before, Date.now())
    this.react(before, time)
    this.landscape.update(this.base)
    this.flow.update(this.base, time)
    this.buildings.update(this.base, this.path.length > 1, time)
    this.beaver.update(this.base, time)
    this.otter.update(this.base, time, delta)
    this.ambience.update(time)
    this.drawTrail()
    this.ui.update(this.base, this.tool, hintFor(this.base, this.tool))
  }

  /** Fit the map between the top and bottom parts of the interface. */
  private frame() {
    const [width, height] = [this.scale.width / RES, this.scale.height / RES]
    const [above, below] = [116, 100]
    // The upper strip of forest may sit behind the interface.
    const from = 40
    const visible = ROWS * TILE + 8 - from
    const zoom = Math.min(width / (COLS * TILE + 30), (height - above - below) / visible)
    const spare = height - above - below - visible * zoom
    const top = from - (above + spare * 0.45) / zoom
    this.cameras.main.setZoom(zoom * RES).centerOn((COLS * TILE) / 2, top + height / zoom / 2)
  }

  /** Sounds and effects for things that happened by themselves. */
  private react(before: BaseState, time: number) {
    const now = this.base
    if (before === now) return
    if (now.leaks.length > before.leaks.length) sfx.splash()
    if (now.leaks.length < before.leaks.length) {
      sfx.good()
      this.beaver.cheer(time)
    }
    if (now.kitchen.ready && !before.kitchen.ready) sfx.great()
    const barn = now.buildings.find((b) => b.kind === 'storage')
    for (const good of ['log', 'plank', 'fish', 'berry'] as const) {
      if (!barn || now.stock[good] <= before.stock[good]) continue
      const c = centre(barn.tile)
      this.effects.rise(good, c.x + (Math.random() - 0.5) * 18, c.y - 26, 22)
      sfx.store()
    }
  }

  private restore() {
    const now = Date.now()
    const saved = loadGame(now)
    this.base = saved ? advance(saved, now) : freshBase()
    if (this.base.damLevel > 1 && !this.base.otterMet) this.ui.open('hello')
    else if (saved && now - saved.updatedAt > 60_000) {
      const text = earned(saved, this.base)
      this.ui.open('welcome', text === NOTHING_EARNED ? text : `While you were away, ${text} floated into the barn.`)
    }
  }

  /** Apply a player action. Returns false when nothing changed. */
  private change(next: BaseState): boolean {
    if (next === this.base) return false
    this.base = next
    saveGame(next)
    return true
  }

  private act(action: string) {
    const [name, detail] = action.split(':')
    const time = this.time.now
    if (name === 'tool') this.tool = detail as Tool
    if (name === 'dam' && this.change(raiseDam(this.base))) this.celebrateDam()
    if (name === 'hut' && this.change(upgradeHut(this.base))) {
      this.ui.dismiss()
      sfx.great()
      this.beaver.cheer(time)
    }
    if (name === 'build' && this.change(buildKitchen(this.base))) {
      this.ui.dismiss()
      sfx.great()
    }
    if (name === 'cook' && this.change(cook(this.base, detail as Dish))) sfx.good()
    if (name === 'collect') this.collect()
    if (name === 'feed' && this.change(feed(this.base, detail as Animal))) {
      this.ui.dismiss()
      sfx.great()
      if (detail === 'otter') this.otter.cheer(time)
      else this.beaver.cheer(time)
    }
    if (name === 'greet') {
      this.change({ ...this.base, otterMet: true })
      this.ui.dismiss()
      sfx.great()
      this.otter.cheer(time)
    }
    if (name === 'reset') {
      this.change(freshBase())
      this.otter.leave()
      this.ui.dismiss()
    }
  }

  private celebrateDam() {
    this.ui.dismiss()
    sfx.great()
    this.cameras.main.shake(380, 0.006)
    this.effects.confetti(wallTop(this.base.damLevel))
    this.beaver.cheer(this.time.now)
    // Give the otter time to swim into view before it says hello.
    if (otterHere(this.base) && !this.base.otterMet) this.time.delayedCall(2600, () => this.ui.open('hello'))
  }

  private collect() {
    const dish = this.base.kitchen.ready
    const kitchen = this.base.buildings.find((b) => b.kind === 'kitchen')
    if (!dish || !kitchen || !this.change(collectDish(this.base))) return
    this.ui.dismiss()
    const c = centre(kitchen.tile)
    this.effects.rise(dish, c.x, c.y - 40, 40, 60)
    this.effects.burst(c.x, c.y - 40, [0xffe066, 0xffffff, 0xff9d3c], 12, 46)
    sfx.great()
  }

  private worldPoint(pointer: Phaser.Input.Pointer): Point {
    return this.cameras.main.getWorldPoint(pointer.x, pointer.y)
  }

  private tileAt({ x, y }: Point): Tile | null {
    const tile = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) }
    return tile.x >= 0 && tile.x < COLS && tile.y >= 0 && tile.y < ROWS ? tile : null
  }

  private press(pointer: Phaser.Input.Pointer) {
    unlockSound()
    this.start = this.worldPoint(pointer)
    const tile = this.tileAt(this.start)
    if (!tile) return
    if (this.tool === 'remove') this.fill(tile)
    else this.path = extendPath([], tile)
  }

  private drag(pointer: Phaser.Input.Pointer) {
    if (!this.start) return
    const tile = this.tileAt(this.worldPoint(pointer))
    if (!tile) return
    if (this.tool === 'remove') this.fill(tile)
    else if (this.path.length > 0) {
      const next = extendPath(this.path, tile)
      if (next.length !== this.path.length) sfx.tap()
      this.path = next
      this.landscape.grid.setVisible(next.length > 1)
    }
  }

  private release(pointer: Phaser.Input.Pointer) {
    const [path, start] = [this.path, this.start]
    this.stop()
    if (!start) return
    if (path.length > 1) {
      if (!this.change(drawCanal(this.base, completePath(this.base, path)))) return
      sfx.splash()
      for (const tile of path) {
        const c = centre(tile)
        if (!buildingAt(tile)) this.effects.burst(c.x, c.y, [0x8a5d38, 0xe3c48b, 0x7ddfe6], 5, 26)
      }
      return
    }
    const end = this.worldPoint(pointer)
    if (Math.hypot(end.x - start.x, end.y - start.y) < 14) this.tap(end)
  }

  private stop() {
    this.path = []
    this.start = null
    this.landscape.grid.setVisible(false)
  }

  private fill(tile: Tile) {
    if (!this.change(removeCanal(this.base, tile))) return
    const c = centre(tile)
    sfx.dig()
    this.effects.burst(c.x, c.y, [0x93cf5a, 0x8a5d38, 0xb7e277], 8, 28)
  }

  private tap(point: Point) {
    const time = this.time.now
    if (this.beaver.isAt(point) || this.otter.isAt(point)) {
      const animal: Animal = this.beaver.isAt(point) ? 'beaver' : 'otter'
      sfx.squeak()
      if (animal === 'beaver') this.beaver.cheer(time)
      else this.otter.cheer(time)
      this.time.delayedCall(420, () => this.ui.isOpen || this.ui.open(animal))
      return
    }
    const tile = this.tileAt(point)
    const kind = tile && buildingAt(tile)
    if (tile?.y === DAM_ROW) {
      sfx.tap()
      this.ui.open('dam')
    }
    if (!tile || !kind) return
    sfx.tap()
    this.buildings.touch(this.base, tile)
    if (kind === 'kitchen' && this.base.kitchen.ready) this.collect()
    else if (SHEETS[kind]) this.ui.open(SHEETS[kind])
  }

  /** The canal being drawn. */
  private drawTrail() {
    const g = this.trail.clear()
    if (this.path.length < 2) return
    const points = this.path.map(centre) as Phaser.Math.Vector2[]
    for (const [width, colour, alpha] of [[32, 0xffffff, 1], [24, 0x4fbfdc, 1]] as const) {
      g.lineStyle(width, colour, alpha).strokePoints(points)
      g.fillStyle(colour, alpha)
      for (const p of points) g.fillCircle(p.x, p.y, width / 2)
    }
  }
}
