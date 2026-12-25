import { sfx } from '../sfx'
import { otterHere, raiseDam, type BaseState } from '../sim/base'
import { assignJob, type Job } from '../sim/beaver'
import { upgradeBuilding } from '../sim/build'
import type { BuildingKind, DecorKind } from '../sim/catalog'
import type { Friend, Good } from '../sim/goods'
import { collectDish, feed } from '../sim/kitchen'
import { DAM_LEFT, DAM_RIGHT, DAM_ROW } from '../sim/map'
import { startRaid } from '../sim/raid'
import { advanceRealm, all, buildRoad, connections, digTunnel, found, goTo, here, newRealm, put, setFlow, type Outpost, type Realm } from '../sim/realm'
import { BALANCE } from '../sim/balance'
import { comeBack, evacuate, lastStand } from '../sim/refuge'
import { chooseCharm } from '../sim/village'
import type { PlaceId } from '../sim/lands'
import { greeting, loadGame, saveGame } from '../storage'
import { Labels } from '../ui/Labels'
import { MiniMap } from '../ui/MiniMap'
import { Ui } from '../ui/Ui'
import { hintFor } from '../ui/hint'
import { World } from '../world/World'
import { simpleAct } from './acts'
import { Controls, type Click, type Screen } from './Controls'
import { Colony } from './Colony'
import { Tools } from './Tools'
import { live } from './life'
import { damParty, harvest, react, smallParty } from './effects'
import type { Mode } from './mode'

const WARN = BALANCE.outpost.warnSeconds
const VISITOR = ['net', 'go', 'opened'] // What a guest may do.
const freshStart = () => newRealm(Date.now(), Math.floor(Math.random() * 2 ** 31))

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
  private readonly colony: Colony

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
      begin: (at) => tools.begin(at), drag: (at) => tools.drag(at), end: () => tools.end(), cancel: () => tools.cancel(), tap: (at, mouse) => this.tap(at, mouse), hover: (at) => tools.hover(at),
    })
    if (saved) this.welcome(saved, now)
    this.colony = new Colony({
      get: () => this.realm,
      change: (next) => this.changeAll(next),
      replace: (next) => this.restart(advanceRealm(next, Date.now()), 'Your village from your other device is here.'),
      show: () => this.enter(),
    }, this.ui)

    live(stage, {
      resize: (width, height) => this.world.resize(width, height),
      save: () => saveGame(this.realm),
      frame: (seconds) => this.update(seconds),
    })
  }

  /** What is on the screen: our own places, or those of a friend. */
  private get shown(): Realm {
    return this.colony?.visit?.realm ?? this.realm
  }
  private get base(): BaseState {
    return here(this.shown)
  }

  private update(seconds: number): void {
    this.time += seconds
    const { visit } = this.colony
    // Our own village catches up when we are home again.
    if (visit) visit.realm = advanceRealm(visit.realm, Date.now())
    else {
      const before = this.realm
      this.realm = advanceRealm(before, Date.now())
      if (before.at === this.realm.at) this.react(here(before))
      this.watchOthers(before)
    }
    this.controls.update(seconds)
    this.world.update(this.base, seconds, this.time, this.tools.path, this.tools.ghost(), connections(this.shown))
    const hint = hintFor(this.shown, this.tools.mode, this.colony.social)
    this.labels.update(this.base, (spot) => this.world.rig.screen(spot), hint.marks)
    this.map.update(this.base, this.world.rig.corners(), this.time)
    this.ui.update(this.shown, this.tools.mode, hint, this.colony.social)
    const greet = visit || this.ui.isOpen ? null : greeting(this.realm)
    if (greet) this.ui.open(greet)
  }

  /** What happens in places that are out of sight. */
  private watchOthers(before: Realm): void {
    for (const place of all(this.realm)) {
      const old = before.places[place.place]
      if (place.place === this.realm.at || !old) continue
      if (place.raid && !old.raid) sfx.howl()
      if ((place.threat ?? 0) <= WARN && (old.threat ?? 0) > WARN) sfx.howl()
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

  private react(before: BaseState): void {
    const now = this.base
    if (before === now) return
    if (now.report && !before.report) {
      this.tools.use({ kind: 'look' })
      this.ui.open('dawn')
      if (now.report.won) this.world.animals.cheer('all', this.time)
      sfx[now.report.won ? 'great' : 'no']()
    }
    if ((now.threat ?? 0) <= WARN && (before.threat ?? 0) > WARN) sfx.howl()
    react(before, now, this.world, this.labels, this.time)
  }

  /** Show another place or village from scratch. */
  private enter(): void {
    this.tools.use({ kind: 'look' })
    this.world.enter(this.base)
    if (this.colony.visit) sfx.splash()
  }
  private restart(realm: Realm, message: string): void {
    this.unread.clear()
    this.changeAll(realm)
    if (this.colony.visit) return
    this.enter()
    if (!this.ui.isOpen) this.ui.open('welcome', message)
  }

  private welcome(saved: Realm, now: number): void {
    if (otterHere(this.base) && !this.base.otterMet) return this.ui.open('hello')
    if (now - saved.places.valley.updatedAt < 60_000) return
    this.ui.open('welcome', harvest(saved, this.realm))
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
    const [name, detail = '', extra = '', more = ''] = action.split(':')
    const id = Number(detail)
    // The welcome sheet opens before there is anything online.
    if (!this.colony || this.colony.visit && !VISITOR.includes(name!)) return
    const simple = simpleAct(this.base, name!, detail, extra)
    if (simple) return void (this.change(simple[0]) && simple[1]())
    switch (name) {
      case 'spin': return this.tools.turn()
      case 'opened': return this.colony.opened()
      case 'net': return void this.colony.act(detail, extra, more, this.ui.values())
      case 'evacuate': return void (this.changeAll(evacuate(this.realm, detail as Outpost, Number(extra))) && sfx.good())
      case 'comeback':
        if (!this.changeAll(comeBack(this.realm, detail as Outpost))) return
        return sfx.great(), lastStand(this.realm.places[detail as Outpost]!) ? undefined : this.ui.dismiss()
      case 'mode': return this.setMode({ kind: detail as 'look' | 'dig' | 'clear' | 'mine' })
      case 'decor': return this.setMode({ kind: 'decor', decor: detail as DecorKind })
      case 'place': return this.setMode({ kind: 'place', building: detail as BuildingKind, at: this.tools.freeSpot(detail as BuildingKind), moving: null, facing: 0 })
      case 'move': {
        const b = this.base.buildings.find((o) => o.id === id)
        if (b) this.setMode({ kind: 'place', building: b.kind, at: { x: b.x, y: b.y }, moving: id, facing: b.facing })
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
      case 'charm':
        this.done(chooseCharm(this.base, detail), sfx.great)
        return this.world.animals.cheer('all', this.time)
      case 'go':
        if (!this.colony.visit) return this.travel(goTo(this.realm, detail as PlaceId))
        this.colony.visit.realm = goTo(this.colony.visit.realm, detail as PlaceId)
        return this.ui.dismiss()
      case 'found': return this.travel(goTo(found(this.realm, detail as Outpost, Date.now()), detail as PlaceId)), this.ui.open('lessons')
      case 'tunnel': return void (this.changeAll(digTunnel(this.realm, detail as Outpost)) && sfx.great())
      case 'road': return void (this.changeAll(buildRoad(this.realm)) && sfx.great())
      case 'flow': return void (this.realm.places[detail as Outpost] && this.change(setFlow(this.realm.places[detail as Outpost]!, extra as Good)))
      case 'mourn':
        this.changeAll({ ...this.realm, fallen: null })
        return this.ui.dismiss()
      case 'raid':
        return void (this.change(startRaid(this.base)) && (this.setMode({ kind: 'look' }), sfx.howl()))
      case 'dam':
        if (this.change(raiseDam(this.base))) this.celebrateDam()
        return
      case 'collect': return this.collect()
      case 'feed':
        return this.done(feed(this.realm.places.valley, detail as Friend), sfx.great), this.world.animals.cheer(detail === 'otter' ? 'otter' : 'all', this.time)
      case 'greet':
        this.done({ ...this.base, otterMet: true }, sfx.great)
        return this.world.animals.cheer('otter', this.time)
      case 'reset':
        this.ui.dismiss()
        return this.restart(freshStart(), 'A new valley, a new beginning.')
    }
  }

  private done(next: BaseState, sound: () => void): void {
    if (!this.change(next)) return
    this.ui.dismiss()
    sound()
  }

  private celebrateDam(): void {
    this.ui.dismiss()
    damParty(this.world, this.time)
    // Give the otter time to swim into view before it says hello.
    if (otterHere(this.base) && !this.base.otterMet) setTimeout(() => this.base.otterMet || this.ui.open('hello'), 2600)
  }

  private collect(): void {
    const dish = this.base.kitchen.ready
    const kitchen = this.base.buildings.find((b) => b.kind === 'kitchen')
    if (!dish || !kitchen || !this.change(collectDish(this.base))) return
    this.ui.dismiss()
    this.labels.float(dish, 1, { x: kitchen.x + 1, y: 2.4, z: kitchen.y + 1 })
    smallParty(this.world, kitchen.x + 1, kitchen.y + 1)
    sfx.great()
  }

  /** A tap while looking around opens whatever is there. */
  private tap(at: Screen, mouse?: Click): void {
    if (this.tools.mode.kind !== 'look') return this.tools.tap(at, mouse)
    for (const animal of this.world.animals.places()) {
      const p = this.world.rig.screen(animal)
      if (Math.hypot(p.x - at.x, p.y - at.y) > 24) continue
      sfx.squeak()
      this.world.animals.cheer(animal.id, this.time)
      if (!this.colony.visit) this.ui.open(animal.id === 'otter' ? 'otter' : `beaver:${animal.id}`)
      return
    }
    if (this.colony.visit) return
    const building = this.world.buildingAt(this.base, at.x, at.y)
    if (building) {
      sfx.tap()
      this.world.village.nudge(building.id)
      if (building.kind === 'kitchen' && this.base.kitchen.ready) this.collect()
      else this.ui.open(`building:${building.id}`)
      return
    }
    const wall = this.tools.barrierAt(at)
    if (wall !== null) {
      sfx.tap()
      return this.ui.open(`wall:${wall}`)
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
