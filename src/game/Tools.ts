import { sfx } from '../sfx'
import { buildingOn, isActive, makeBuilding, type BaseState } from '../sim/base'
import { clearTile, countOf, fits, limitOf, markRock, moveBuilding, placeBuilding, placeDecor } from '../sim/build'
import { completePath, dragPath, drawCanal, extendPath } from '../sim/canals'
import { BARRIERS, BUILDINGS, type BuildingKind } from '../sim/catalog'
import { isLand, tileIndex, type Dir, type Tile } from '../sim/map'
import { reachOf } from '../sim/watch'
import type { Ghost, Reach } from '../world/Marks'
import { buildingShape } from '../world/Village'
import type { World } from '../world/World'
import { ROCK_HEIGHT } from '../world/land'
import type { Click, Screen } from './Controls'
import type { Mode } from './mode'

/** Tiles between a suggested place and other buildings. */
const ROOM = 2
/** Pixels between a sign above a building and the building itself. */
const SIGN = 34

/** Everything a finger can do to the map: digging, clearing, decorating and placing. */
export class Tools {
  mode: Mode = { kind: 'look' }
  path: Tile[] = []
  private marking = true
  private finger: Screen | null = null
  /** Distance between the finger and the corner of the building being placed. */
  private grip: { x: number; z: number } | null = null

  constructor(
    private readonly world: World,
    private readonly state: () => BaseState,
    /** Apply a change to the game. Returns false when nothing changed. */
    private readonly change: (next: BaseState) => boolean,
  ) {}

  private get base(): BaseState {
    return this.state()
  }

  use(mode: Mode): void {
    this.mode = mode
    this.cancel()
    this.world.village.hidden = mode.kind === 'place' ? mode.moving : null
  }

  ghost(): Ghost | null {
    if (this.mode.kind !== 'place') return null
    const { building, at, moving } = this.mode
    const old = this.base.buildings.find((b) => b.id === moving)
    return { at, size: BUILDINGS[building].size, allowed: fits(this.base, building, at, old), shape: buildingShape(building, Math.max(1, old?.level ?? 1)), facing: this.mode.facing }
  }

  /** How far defences reach: the one being placed or looked at, and faintly the others of its kind. */
  circles(sheet: string | null): Reach[] {
    const { mode } = this
    const seen = sheet?.startsWith('building:') ? this.base.buildings.find((b) => b.id === Number(sheet.slice(9))) : undefined
    const kind = mode.kind === 'place' ? mode.building : seen?.kind
    if (!kind || !reachOf(kind, 1)) return []
    const circle = (of: BuildingKind, at: Tile, level: number, main: boolean): Reach => ({ x: at.x + BUILDINGS[of].size / 2, z: at.y + BUILDINGS[of].size / 2, r: reachOf(of, level)!, main })
    const held = mode.kind === 'place' ? mode : null
    const others = this.base.buildings.filter((b) => reachOf(b.kind, 1) && b.id !== held?.moving && (held || b === seen))
    const own = held && circle(kind, held.at, this.base.buildings.find((b) => b.id === held.moving)?.level ?? 1, true)
    return [...others.map((b) => circle(b.kind, b, b.level, b === seen)), ...(own ? [own] : [])]
  }

  /** Turn what is being placed by a quarter. */
  turn(): void {
    if (this.mode.kind !== 'place') return
    this.mode = { ...this.mode, facing: ((this.mode.facing + 1) % 4) as Dir }
    sfx.tap()
  }

  /** The mouse moves without a button pressed: what is being placed follows it. */
  hover(at: Screen): void {
    if (this.mode.kind === 'place' && !this.grip) this.follow(at, true)
  }
  private follow(at: Screen, silent = false): void {
    const tile = this.tileAt(at)
    if (!tile || this.mode.kind !== 'place') return
    const { size } = BUILDINGS[this.mode.building]
    this.moveGhost({ x: tile.x - Math.floor((size - 1) / 2), y: tile.y - Math.floor((size - 1) / 2) }, silent)
  }

  /** `more` keeps the same building in hand, as long as there may be another. */
  confirm(more = false): void {
    if (this.mode.kind !== 'place') return
    const { building, at, moving, facing } = this.mode
    if (!this.change(moving === null ? placeBuilding(this.base, building, at, facing) : moveBuilding(this.base, moving, at, facing))) return sfx.no()
    const { size } = BUILDINGS[building]
    this.world.particles.burst(at.x + size / 2, 0.2, at.y + size / 2, [0x7a5a3a, 0xb58a57, 0x86a548], 24, 2.6)
    sfx.dig()
    if (more && moving === null && countOf(this.base, building) < limitOf(this.base, building)) return
    this.use({ kind: 'look' })
  }

  /** Free place closest to the middle of the screen: watered, with room for canals around it, and not hidden behind a roof. */
  freeSpot(kind: BuildingKind): Tile {
    const { x, z } = this.world.rig.target
    const from = { x: Math.round(x - 0.5), y: Math.round(z - 0.5) }
    const { size } = BUILDINGS[kind]
    let cramped: Tile | null = null
    let hidden: Tile | null = null
    for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const at = { x: from.x + dx, y: from.y + dy }
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !isLand(at) || !fits(this.base, kind, at)) continue
      const inView = Array.from({ length: size * 2 }, (_, i) => ({ x: at.x + (i % size), y: at.y + size + Math.floor(i / size) })).every((t) => !buildingOn(this.base, t))
      const watered = isActive(this.base, makeBuilding(0, kind, at, 1))
      const roomy = this.base.buildings.every((b) => at.x >= b.x + BUILDINGS[b.kind].size + ROOM || b.x >= at.x + size + ROOM || at.y >= b.y + BUILDINGS[b.kind].size + ROOM || b.y >= at.y + size + ROOM)
      if (inView && watered && roomy) return at
      if (inView) cramped ??= at
      hidden ??= at
    }
    return cramped ?? hidden ?? from
  }

  /** The wall, fence or gate under a point, also when only its top is there. */
  barrierAt({ x, y }: Screen): number | null {
    for (const height of [0.7, 0]) {
      const p = this.world.rig.ground(x, y, height)
      const tile = p && { x: Math.floor(p.x), y: Math.floor(p.z) }
      if (tile && isLand(tile) && BARRIERS[this.base.decor[tileIndex(tile)]!]) return tileIndex(tile)
    }
    return null
  }

  tileAt({ x, y }: Screen): Tile | null {
    const at = (height: number): Tile | null => {
      const p = this.world.rig.ground(x, y, height)
      const tile = p && { x: Math.floor(p.x), y: Math.floor(p.z) }
      return tile && isLand(tile) ? tile : null
    }
    // Rock stands above the floor, so the finger touches its top first.
    const top = this.base.rock.length ? at(ROCK_HEIGHT) : null
    return top && this.base.rock[tileIndex(top)] ? top : at(0)
  }

  begin(at: Screen): boolean {
    const { mode } = this
    if (mode.kind === 'look') return false
    if (mode.kind === 'place') {
      const p = this.world.rig.ground(at.x, at.y)
      const { size } = BUILDINGS[mode.building]
      // The roof hangs over the tiles behind it, so be generous upwards.
      const hit = p && p.x > mode.at.x - 0.6 && p.x < mode.at.x + size + 0.6 && p.z > mode.at.y - 1.6 && p.z < mode.at.y + size + 0.6
      this.grip = hit ? { x: p.x - mode.at.x, z: p.z - mode.at.y } : null
      return this.grip !== null
    }
    const tile = this.tileAt(at)
    if (!tile) return false
    if (mode.kind === 'mine') {
      const rock = this.base.rock[tileIndex(tile)] ?? 0
      // The first tile decides whether this stroke marks rock or takes marks away. It may start on the open floor.
      this.marking = rock !== 2
      return true
    }
    if (mode.kind === 'dig') this.path = extendPath(this.base, [], this.dock(at) ?? this.dock({ x: at.x, y: at.y + SIGN }) ?? tile)
    // Starting on a rock or tree moves the camera instead.
    return mode.kind !== 'dig' || this.path.length > 0
  }

  drag(at: Screen): void {
    if (this.mode.kind === 'place') {
      const p = this.world.rig.ground(at.x, at.y)
      if (!p || !this.grip) return
      this.moveGhost({ x: Math.round(p.x - this.grip.x), y: Math.round(p.z - this.grip.z) })
      return
    }
    const tile = this.tileAt(at)
    this.finger = at
    if (!tile) return
    if (this.mode.kind === 'dig') {
      const next = dragPath(this.base, this.path, tile)
      if (next.length !== this.path.length) sfx.tap()
      this.path = next
    } else this.edit(tile, false)
  }

  private moveGhost(at: Tile, silent = false): void {
    if (this.mode.kind !== 'place' || !isLand(at) || (at.x === this.mode.at.x && at.y === this.mode.at.y)) return
    this.mode = { ...this.mode, at }
    if (!silent) sfx.tap()
  }

  /** The building that is seen under the finger, also when that is its roof. */
  private dock({ x, y }: Screen): Tile | null {
    const b = this.world.buildingAt(this.base, x, y)
    return b && { x: b.x, y: b.y }
  }

  end(): void {
    const goal = this.mode.kind === 'dig' && this.finger ? this.dock(this.finger) ?? this.dock({ x: this.finger.x, y: this.finger.y + SIGN }) : null
    const path = goal ? dragPath(this.base, this.path, goal) : this.path
    this.cancel()
    if (path.length < 2 || !this.change(drawCanal(this.base, completePath(this.base, path)))) return
    sfx.splash()
    for (const t of path) if (this.base.canals[tileIndex(t)]) this.world.particles.burst(t.x + 0.5, 0.1, t.y + 0.5, [0x7b5a3a, 0x6d4f33, 0x86a548], 5, 1.7)
  }

  cancel(): void {
    this.path = []
    this.finger = null
    this.grip = null
  }

  private edit(tile: Tile, tapped: boolean): void {
    const { mode, base } = this
    const at = tileIndex(tile)
    if (mode.kind === 'mine') {
      if (this.change(markRock(base, tile, tapped ? base.rock[at] === 1 : this.marking))) sfx.tap()
      return
    }
    if (mode.kind === 'decor') {
      if (this.change(placeDecor(base, mode.decor, tile))) sfx.dig()
      return
    }
    // Trees only disappear with a deliberate tap.
    if (mode.kind !== 'clear' || (!tapped && !base.canals[at] && !base.decor[at]) || !this.change(clearTile(base, tile))) return
    sfx.dig()
    this.world.particles.burst(tile.x + 0.5, 0.2, tile.y + 0.5, [0x7b5a3a, 0x86a548, 0x9c6e45], 8, 2)
  }

  /** A tap with a tool in hand. */
  tap(at: Screen, mouse?: Click): void {
    if (mouse && this.mode.kind === 'place') {
      this.follow(at, true)
      return this.confirm(mouse.shift)
    }
    const tile = this.tileAt(at)
    if (!tile) return
    if (this.mode.kind !== 'place') return this.edit(tile, true)
    if (!this.grip) this.follow(at)
  }
}
