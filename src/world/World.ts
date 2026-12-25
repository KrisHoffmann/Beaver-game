import { ACESFilmicToneMapping, Box3, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, Scene, Vector3, WebGLRenderer } from 'three'
import type { BaseState, Building } from '../sim/base'
import { BUILDINGS } from '../sim/catalog'
import type { PlaceId } from '../sim/lands'
import type { Tile } from '../sim/map'
import type { Connection } from '../sim/realm'
import { Animals } from './Animals'
import { CameraRig } from './CameraRig'
import { DamWall } from './DamWall'
import { Flow } from './Flow'
import { Ground } from './Ground'
import { Marks, type Ghost, type Reach } from './Marks'
import { Nature } from './Nature'
import { Night } from './Night'
import { Particles } from './Particles'
import { Portals } from './Portals'
import { seasonOf } from '../sim/season'
import { Shore } from './Shore'
import { weather } from './view'
import { Raiders } from './Raiders'
import { Village, buildingShape } from './Village'
import { Lake, flowTime } from './water'

const SUN = new Vector3(-10, 17, 8)

/** Everything that can be seen in one place. */
function makeSet(state: BaseState, particles: Particles) {
  const scene = new Scene()
  const fog = new Fog(0, 50, 90)
  const sun = new DirectionalLight(0xffffff, 2.7)
  const sky = new HemisphereLight(0xffffff, 0x6b5a3c, 1.55)
  scene.fog = fog
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.03
  sun.shadow.bias = -0.0006
  const nature = new Nature(state.place)
  const set = {
    place: state.place, scene, fog, sun, nature,
    night: new Night(state.place, scene, sun, sky, fog),
    ground: new Ground(state), lake: new Lake(state), dam: new DamWall(particles),
    village: new Village(particles), animals: new Animals(state, particles, nature),
    flow: new Flow(), raiders: new Raiders(particles), portals: new Portals(), marks: new Marks(), shore: new Shore(),
  }
  scene.add(
    sky, sun, sun.target, set.night.lamps, set.ground.group, set.lake.mesh, set.dam.group, set.village.group, nature.group,
    set.animals.group, set.flow.group, set.raiders.group, set.portals.group, set.marks.group, set.shore.group, particles.mesh,
  )
  return set
}

/** The 3D world. It draws the state and knows nothing about the rules. */
export class World {
  readonly rig = new CameraRig()
  readonly particles = new Particles()
  private readonly renderer: WebGLRenderer
  private set: ReturnType<typeof makeSet>

  constructor(parent: HTMLElement, state: BaseState) {
    this.renderer = new WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' })
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    parent.append(this.renderer.domElement)
    this.set = makeSet(state, this.particles)
  }

  get animals(): Animals {
    return this.set.animals
  }
  get village(): Village {
    return this.set.village
  }
  get portals(): Portals {
    return this.set.portals
  }
  get place(): PlaceId {
    return this.set.place
  }

  /** Travel to another place, or start this one afresh. */
  enter(state: BaseState): void {
    const { ground, nature, sun } = this.set
    ground.dispose()
    nature.dispose()
    sun.shadow.dispose()
    this.set = makeSet(state, this.particles)
    this.rig.goTo(20, 14.2, true)
  }

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setSize(width, height)
    this.rig.resize(width, height)
  }

  update(state: BaseState, seconds: number, time: number, path: readonly Tile[], ghost: Ghost | null, links: readonly Connection[], circles: readonly Reach[]): void {
    if (state.place !== this.set.place) this.enter(state)
    const { ground, lake, dam, nature, village, animals, flow, raiders, portals, night, marks, scene, shore } = this.set
    flowTime(time)
    this.rig.update(seconds)
    this.turnSeason(state, seconds)
    ground.update(state)
    lake.update(state, seconds)
    dam.update(state, seconds)
    shore.update(state, seconds, time, lake.height)
    nature.update(state, this.rig.view(), time)
    village.update(state, seconds, time)
    animals.earshot = this.rig.view()
    animals.update(state, seconds, time, lake.height)
    flow.update(state, time)
    raiders.update(state, seconds, time)
    portals.update(links, state.place, time)
    night.update(state, seconds, this.rig.target)
    marks.update(path, ghost, time)
    marks.circles(circles)
    this.particles.update(seconds)
    this.light()
    this.renderer.render(scene, this.rig.camera)
  }

  private turnSeason(state: BaseState, seconds: number): void {
    const now = seasonOf(state)
    const ease = (value: { value: number }, goal: number) => (value.value += (goal - value.value) * Math.min(1, seconds * 0.6))
    ease(weather.snow, now === 'winter' ? 1 : 0)
    ease(weather.autumn, now === 'autumn' ? 1 : 0)
  }

  /** The boat or the lighthouse under a point on the screen. */
  onWater(state: BaseState, x: number, y: number): 'market' | 'colony' | null {
    return this.set.shore.at(state, (height) => this.rig.ground(x, y, height))
  }

  /** Building under a point on the screen, roof included. */
  buildingAt(state: BaseState, x: number, y: number): Building | null {
    const { ray } = this.rig.aim(x, y)
    let best: { building: Building; distance: number } | null = null
    for (const building of state.buildings) {
      const { size } = BUILDINGS[building.kind]
      const shape = buildingShape(building.kind, Math.max(1, building.level))
      if (!shape.boundingBox) shape.computeBoundingBox()
      const box = new Box3(new Vector3(building.x, 0, building.y), new Vector3(building.x + size, shape.boundingBox!.max.y, building.y + size))
      const hit = ray.intersectBox(box, new Vector3())
      const distance = hit ? hit.distanceTo(ray.origin) : Infinity
      if (distance < (best?.distance ?? Infinity)) best = { building, distance }
    }
    return best?.building ?? null
  }

  /** The shadow follows the camera in whole steps, so its edges do not shimmer. */
  private light(): void {
    const { fog, sun } = this.set
    // Only the far hills fade into the mist, however far the player zooms out.
    const away = this.rig.camera.position.distanceTo(this.rig.target)
    fog.near = away + 16
    fog.far = away + 52
    const { left, right, top, bottom } = this.rig.view()
    const reach = Math.ceil(Math.max(right - left, bottom - top) * 0.36 + 2) * 1.4
    const { camera } = sun.shadow
    if (camera.right !== reach) {
      Object.assign(camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 90 })
      camera.updateProjectionMatrix()
    }
    sun.target.position.set(Math.round(this.rig.target.x), 0, Math.round((top + bottom) / 2))
    sun.position.copy(sun.target.position).addScaledVector(SUN, 2)
  }
}
