import { sfx, unlockSound } from '../sfx'
import { otterHere, raiseDam, type BaseState } from '../sim/base'
import { assignJob, type Job } from '../sim/beaver'
import { upgradeBuilding } from '../sim/build'
import { BUILDINGS, type BuildingKind, type DecorKind } from '../sim/catalog'
import { GOODS, type Dish, type Friend, type Good } from '../sim/goods'
import { collectDish, cook, feed } from '../sim/kitchen'
import { DAM_LEFT, DAM_RIGHT, DAM_ROW } from '../sim/map'
import { startRaid } from '../sim/raid'
import { advanceRealm, all, buildRoad, connections, digTunnel, found, goTo, here, newRealm, put, setFlow, type Outpost, type Realm } from '../sim/realm'
import { chooseCharm, raiseGuild, staffGuild, type Trade } from '../sim/village'
import type { PlaceId } from '../sim/lands'
import { loadGame, saveGame } from '../storage'
import { Labels } from '../ui/Labels'
import { MiniMap } from '../ui/MiniMap'
import { Ui } from '../ui/Ui'
import { hintFor } from '../ui/hint'
import { GOOD_NAMES } from '../ui/words'
import { World } from '../world/World'
import { Controls, type Screen } from './Controls'
import { Tools } from './Tools'
import type { Mode } from './mode'

const SAVE_EVERY_MS = 5000
const CONFETTI = [0xd9583f, 0xffd75e, 0x5cb4cc, 0x86a548]
const freshStart = () => newRealm(Date.now(), Math.floor(Math.random() * 2 ** 31))

const total = (realm: Realm, good: Good): number => all(realm).reduce((sum, p) => sum + p.stock[good], 0)

/** Connects the rules, the 3D world, the interface and the player's fingers. */
export class Game {
  private realm: Realm
  /** Places where a night ended while the player was somewhere else. */
  private readonly unread = new Set<PlaceId>()
  private time = 0
  private readonly world: World
  private readonly tools: Tools
  private readonly ui: Ui
  private readonly labels: Labels
  private readonly map: MiniMap
  private readonly controls: Controls

  constructor(stage: HTMLElement) {
    const now = Date.now()
    const saved = loadGame(now)
    this.realm = saved ? advanceRealm(saved, now) : freshStart()
    const view = stage.querySelector<HTMLElement>('#game')!
    this.world = new World(view, this.base)
    this.ui = new Ui(stage, (action) => this.act(action))
    this.labels = new Labels(this.ui.part('labels'))
    this.map = new MiniMap(this.ui.part('map') as HTMLCanvasElement, (x, z) => this.world.rig.goTo(x, z))
    this.tools = new Tools(this.world, () => this.base, (next) => this.change(next))
    const { tools } = this
    this.controls = new Controls(view, this.world.rig, {
      begin: (at) => tools.begin(at), drag: (at) => tools.drag(at), end: () => tools.end(), cancel: () => tools.cancel(), tap: (at) => this.tap(at),
    })
    if (saved) this.welcome(saved, now)

    new ResizeObserver(() => {
      if (stage.clientWidth > 0 && stage.clientHeight > 0) this.world.resize(stage.clientWidth, stage.clientHeight)
    }).observe(stage)
    stage.addEventListener('pointerdown', unlockSound, { capture: true })
    setInterval(() => saveGame(this.realm), SAVE_EVERY_MS)
    // Phones often close a page without warning, so save as soon as it is hidden.
    document.addEventListener('visibilitychange', () => document.hidden && saveGame(this.realm))
    window.addEventListener('pagehide', () => saveGame(this.realm))
    let last = performance.now()
    const frame = (at: number) => {
      const seconds = Math.min(0.1, (at - last) / 1000)
      last = at
      this.update(seconds)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }

  private get base(): BaseState {
    return here(this.realm)
  }

  private update(seconds: number): void {
    this.time += seconds
    const before = this.realm
    this.realm = advanceRealm(before, Date.now())
    if (before.at === this.realm.at) this.react(here(before))
    this.watchOthers(before)
    this.controls.update(seconds)
    this.world.update(this.base, seconds, this.time, this.tools.path, this.tools.ghost(), connections(this.realm))
    this.labels.update(this.base, (spot) => this.world.rig.screen(spot))
    this.map.update(this.base, this.world.rig.corners(), this.time)
    this.ui.update(this.realm, this.tools.mode, hintFor(this.realm, this.tools.mode))
  }

  /** What happens in places that are out of sight. */
  private watchOthers(before: Realm): void {
    for (const place of all(this.realm)) {
      const old = before.places[place.place]
      if (place.place === this.realm.at || !old) continue
      if (place.raid && !old.raid) sfx.howl()
      if (place.report && !old.report) this.unread.add(place.place)
    }
    if (!this.realm.fallen || before.fallen) return
    this.tools.use({ kind: 'look' })
    this.ui.open('fallen')
    sfx.no()
  }

  private travel(realm: Realm): void {
    if (realm === this.realm) return
    this.realm = realm
    saveGame(realm)
    this.setMode({ kind: 'look' })
    sfx.splash()
    if (this.unread.delete(realm.at)) this.ui.open('dawn')
  }

  /** Sounds and effects for things that happened by themselves. */
  private react(before: BaseState): void {
    const now = this.base
    if (before === now) return
    const barn = now.buildings.find((b) => b.kind === 'barn')
    for (const good of GOODS) {
      const more = now.stock[good] - before.stock[good]
      if (!barn || more <= 0) continue
      this.labels.float(good, more, { x: barn.x + 0.5 + Math.random(), y: 2, z: barn.y + 1 })
    }
    if (now.report && !before.report) {
      this.tools.use({ kind: 'look' })
      this.ui.open('dawn')
      if (now.report.won) this.world.animals.cheer('all', this.time)
      sfx[now.report.won ? 'great' : 'no']()
    }
    if (now.leaks.length > before.leaks.length) sfx.splash()
    if (now.leaks.length < before.leaks.length) sfx.good()
    if (now.kitchen.ready && !before.kitchen.ready) sfx.great()
    for (const b of now.buildings) {
      const old = before.buildings.find((o) => o.id === b.id)
      if (!old || old.level === b.level) continue
      const middle = BUILDINGS[b.kind].size / 2
      this.world.particles.burst(b.x + middle, 1.6, b.y + middle, CONFETTI, 40, 3.4, 0.12)
      this.world.animals.cheer('all', this.time)
      sfx.great()
    }
  }

  private welcome(saved: Realm, now: number): void {
    if (otterHere(this.base) && !this.base.otterMet) return this.ui.open('hello')
    if (now - saved.places.valley.updatedAt < 60_000) return
    const more = GOODS.map((g) => [total(this.realm, g) - total(saved, g), GOOD_NAMES[g].toLowerCase()] as const).filter(([n]) => n > 0).map(([n, name]) => `${n} ${name}`)
    const text = more.length > 1 ? `${more.slice(0, -1).join(', ')} and ${more[more.length - 1]!}` : more[0]
    this.ui.open('welcome', text ? `While you were away, your animals and canals brought in ${text}.` : 'Everything is just as you left it.')
  }

  /** Apply a player action. Returns false when nothing changed. */
  private change(next: BaseState): boolean {
    return next !== this.realm.places[next.place] && this.changeAll(put(this.realm, next))
  }
  private changeAll(next: Realm): boolean {
    if (next === this.realm) return false
    this.realm = next
    saveGame(next)
    return true
  }

  private setMode(mode: Mode): void {
    this.tools.use(mode)
    this.ui.dismiss()
  }

  private act(action: string): void {
    const [name, detail = '', extra] = action.split(':')
    const id = Number(detail)
    switch (name) {
      case 'mode': return this.setMode({ kind: detail as 'look' | 'dig' | 'clear' | 'mine' })
      case 'decor': return this.setMode({ kind: 'decor', decor: detail as DecorKind })
      case 'place': return this.setMode({ kind: 'place', building: detail as BuildingKind, at: this.tools.freeSpot(detail as BuildingKind), moving: null })
      case 'move': {
        const b = this.base.buildings.find((o) => o.id === id)
        if (b) this.setMode({ kind: 'place', building: b.kind, at: { x: b.x, y: b.y }, moving: id })
        return
      }
      case 'confirm': return this.tools.confirm()
      case 'upgrade': return this.done(upgradeBuilding(this.base, id), sfx.good)
      case 'job':
        if (this.change(assignJob(this.base, id, extra as Job))) {
          sfx.good()
          this.world.animals.cheer(id, this.time)
        }
        return
      case 'staff':
        if (this.change(staffGuild(this.base, detail as Trade, extra === '1' ? 1 : -1))) sfx.good()
        return
      case 'teach':
        if (this.change(raiseGuild(this.base, detail as Trade))) sfx.great()
        return
      case 'charm':
        this.done(chooseCharm(this.base, detail), sfx.great)
        return this.world.animals.cheer('all', this.time)
      case 'go': return this.travel(goTo(this.realm, detail as PlaceId))
      case 'found': return this.travel(goTo(found(this.realm, detail as Outpost, Date.now()), detail as PlaceId))
      case 'tunnel':
        if (this.changeAll(digTunnel(this.realm, detail as Outpost))) sfx.great()
        return
      case 'road':
        if (this.changeAll(buildRoad(this.realm))) sfx.great()
        return
      case 'flow': {
        const outpost = this.realm.places[detail as Outpost]
        if (outpost) this.change(setFlow(outpost, extra as Good))
        return
      }
      case 'mourn':
        this.changeAll({ ...this.realm, fallen: null })
        return this.ui.dismiss()
      case 'raid':
        if (!this.change(startRaid(this.base))) return
        this.setMode({ kind: 'look' })
        return sfx.howl()
      case 'dam':
        if (this.change(raiseDam(this.base))) this.celebrateDam()
        return
      case 'cook':
        if (this.change(cook(this.base, detail as Dish))) sfx.good()
        return
      case 'collect': return this.collect()
      case 'feed':
        this.done(feed(this.realm.places.valley, detail as Friend), sfx.great)
        return this.world.animals.cheer(detail === 'otter' ? 'otter' : 'all', this.time)
      case 'greet':
        this.done({ ...this.base, otterMet: true }, sfx.great)
        return this.world.animals.cheer('otter', this.time)
      case 'reset':
        this.unread.clear()
        this.changeAll(freshStart())
        this.world.enter(this.base)
        return this.setMode({ kind: 'look' })
    }
  }

  private done(next: BaseState, sound: () => void): void {
    if (!this.change(next)) return
    this.ui.dismiss()
    sound()
  }

  private celebrateDam(): void {
    this.ui.dismiss()
    sfx.great()
    const { rig, particles, animals } = this.world
    rig.goTo((DAM_LEFT + DAM_RIGHT) / 2 + 0.5, DAM_ROW + 3)
    rig.shake()
    for (let x = DAM_LEFT + 1; x <= DAM_RIGHT; x += 3) particles.burst(x, 2, DAM_ROW + 1, CONFETTI, 14, 3.4, 0.13)
    animals.cheer('all', this.time)
    // Give the otter time to swim into view before it says hello.
    if (otterHere(this.base) && !this.base.otterMet) setTimeout(() => this.base.otterMet || this.ui.open('hello'), 2600)
  }

  private collect(): void {
    const dish = this.base.kitchen.ready
    const kitchen = this.base.buildings.find((b) => b.kind === 'kitchen')
    if (!dish || !kitchen || !this.change(collectDish(this.base))) return
    this.ui.dismiss()
    this.labels.float(dish, 1, { x: kitchen.x + 1, y: 2.4, z: kitchen.y + 1 })
    this.world.particles.burst(kitchen.x + 1, 2.2, kitchen.y + 1, CONFETTI, 16, 2)
    sfx.great()
  }

  /** A tap while looking around opens whatever is there. */
  private tap(at: Screen): void {
    if (this.tools.mode.kind !== 'look') return this.tools.tap(at)
    for (const animal of this.world.animals.places()) {
      const p = this.world.rig.screen(animal)
      if (Math.hypot(p.x - at.x, p.y - at.y) > 24) continue
      sfx.squeak()
      this.world.animals.cheer(animal.id, this.time)
      this.ui.open(animal.id === 'otter' ? 'otter' : `beaver:${animal.id}`)
      return
    }
    const building = this.world.buildingAt(this.base, at.x, at.y)
    if (building) {
      sfx.tap()
      this.world.village.nudge(building.id)
      if (building.kind === 'kitchen' && this.base.kitchen.ready) this.collect()
      else this.ui.open(`building:${building.id}`)
      return
    }
    const p = this.world.rig.ground(at.x, at.y)
    const mouth = p && this.world.portals.at(p.x, p.z)
    if (mouth) {
      sfx.tap()
      return this.ui.open(`link:${mouth}`)
    }
    if (p && p.x > DAM_LEFT && p.x < DAM_RIGHT + 1 && p.z > DAM_ROW - 2 && p.z < DAM_ROW + 1) {
      sfx.tap()
      this.ui.open('dam')
    }
  }
}
