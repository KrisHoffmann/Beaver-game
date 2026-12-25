import { ACESFilmicToneMapping, Box3, Color, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, Scene, Vector3, WebGLRenderer } from 'three'
import type { BaseState, Building } from '../sim/base'
import { BUILDINGS } from '../sim/catalog'
import type { Tile } from '../sim/map'
import { Animals } from './Animals'
import { CameraRig } from './CameraRig'
import { DamWall } from './DamWall'
import { Flow } from './Flow'
import { Ground } from './Ground'
import { Marks, type Ghost } from './Marks'
import { Nature } from './Nature'
import { Particles } from './Particles'
import { Village, buildingShape } from './Village'
import { Raiders } from './Raiders'
import { Night } from './Night'
import { Lake, flowTime } from './water'

const SUN = new Vector3(-10, 17, 8)

/** The 3D world. It draws the state and knows nothing about the rules. */
export class World {
  readonly rig = new CameraRig()
  readonly particles = new Particles()
  readonly animals: Animals
  readonly village: Village
  private readonly raiders: Raiders
  private readonly night: Night
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly fog = new Fog(0x8fa8a0, 50, 90)
  private readonly sun = new DirectionalLight(0xffe0ad, 2.7)
  private readonly ground: Ground
  private readonly lake: Lake
  private readonly dam: DamWall
  private readonly nature = new Nature()
  private readonly flow = new Flow()
  private readonly marks = new Marks()

  constructor(parent: HTMLElement, state: BaseState) {
    this.renderer = new WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' })
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    parent.append(this.renderer.domElement)

    this.scene.background = new Color(0x8fa8a0)
    this.scene.fog = this.fog
    const sky = new HemisphereLight(0xcfdfe8, 0x6b5a3c, 1.55)
    this.night = new Night(this.scene, this.sun, sky, this.fog)
    this.scene.add(sky, this.sun, this.sun.target, this.night.lamps)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.normalBias = 0.03
    this.sun.shadow.bias = -0.0006

    this.ground = new Ground(state)
    this.lake = new Lake(state)
    this.dam = new DamWall(this.particles)
    this.village = new Village(this.particles)
    this.animals = new Animals(state, this.particles, this.nature)
    this.raiders = new Raiders(this.particles)
    this.scene.add(
      this.raiders.group,
      this.ground.group, this.lake.mesh, this.dam.group, this.village.group, this.nature.group,
      this.animals.group, this.flow.group, this.particles.mesh, this.marks.group,
    )
  }

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setSize(width, height)
    this.rig.resize(width, height)
  }

  update(state: BaseState, seconds: number, time: number, path: readonly Tile[], ghost: Ghost | null): void {
    flowTime(time)
    this.rig.update(seconds)
    this.ground.update(state)
    this.lake.update(state, seconds)
    this.dam.update(state, seconds)
    this.nature.update(state, this.rig.view(), time)
    this.village.update(state, seconds, time)
    this.animals.earshot = this.rig.view()
    this.animals.update(state, seconds, time, this.lake.height)
    this.flow.update(state, time)
    this.raiders.update(state, seconds, time)
    this.night.update(state, seconds, this.rig.target)
    this.marks.update(path, ghost, time)
    this.particles.update(seconds)
    this.light()
    this.renderer.render(this.scene, this.rig.camera)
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
    // Only the far hills fade into the mist, however far the player zooms out.
    const away = this.rig.camera.position.distanceTo(this.rig.target)
    this.fog.near = away + 16
    this.fog.far = away + 52
    const { left, right, top, bottom } = this.rig.view()
    const reach = Math.ceil(Math.max(right - left, bottom - top) * 0.36 + 2) * 1.4
    const { shadow } = this.sun
    if (shadow.camera.right !== reach) {
      Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 90 })
      shadow.camera.updateProjectionMatrix()
    }
    this.sun.target.position.set(Math.round(this.rig.target.x), 0, Math.round((top + bottom) / 2))
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 2)
  }
}
