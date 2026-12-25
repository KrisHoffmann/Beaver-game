import { Color, Group, PointLight, Scene, type DirectionalLight, type Fog, type HemisphereLight, type Vector3 } from 'three'
import type { BaseState } from '../sim/base'
import { HOMES } from '../sim/catalog'
import { DIRS, neighbour, tileAt, tileIndex } from '../sim/map'
import { LANDS, type PlaceId } from '../sim/lands'
import { LOOKS } from './looks'
import { dusk } from './view'

const MOON = { sun: new Color(0x8fb0e8), sky: new Color(0x5d78a8), mist: new Color(0x1c2b3a) }
const LAMPS = 4

/** Turns day into night while there is a raid, with warm light around the nearest lamps. */
export class Night {
  readonly lamps = new Group()
  private readonly day: { sun: Color; sky: Color; mist: Color }
  private readonly dark: number
  private readonly lights = Array.from({ length: LAMPS }, () => new PointLight(0xffb050, 0, 5.5, 1.4))

  constructor(place: PlaceId, private readonly scene: Scene, private readonly sun: DirectionalLight, private readonly sky: HemisphereLight, private readonly fog: Fog) {
    this.lamps.add(...this.lights)
    const { sun: s, sky: k, mist, dark } = LOOKS[place]
    this.day = { sun: new Color(s), sky: new Color(k), mist: new Color(mist) }
    this.dark = dark
    dusk.value = dark
  }

  update(state: BaseState, seconds: number, middle: Vector3): void {
    const goal = state.raid && !state.raid.day ? 1 : this.dark
    dusk.value += Math.max(-seconds * 0.5, Math.min(seconds * 0.5, goal - dusk.value))
    const dark = dusk.value * dusk.value * (3 - 2 * dusk.value)
    this.sun.color.lerpColors(this.day.sun, MOON.sun, dark)
    this.sun.intensity = 2.7 - dark * 1.4
    this.sky.color.lerpColors(this.day.sky, MOON.sky, dark)
    this.sky.intensity = 1.55 - dark * 0.2
    this.fog.color.lerpColors(this.day.mist, MOON.mist, dark)
    this.scene.background = this.fog.color
    // The number of lights stays the same, otherwise every material is compiled again.
    const spots = dark > 0 ? lampSpots(state).sort((a, b) => far(a, middle) - far(b, middle)) : []
    this.lights.forEach((light, i) => {
      const spot = spots[i]
      light.intensity = spot ? dark * 9 : 0
      if (spot) light.position.set(spot.x, spot.y, spot.z)
    })
  }
}

interface Spot {
  x: number
  y: number
  z: number
}
const far = (a: Spot, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z)

function lampSpots(state: BaseState): Spot[] {
  const lanterns = state.decor.flatMap((d, i) => (d === 'lantern' || d === 'gate' || d === 'irongate' ? [{ x: tileAt(i).x + 0.5, y: 1.3, z: tileAt(i).y + 0.7 }] : []))
  const homes = state.buildings.filter((b) => b.level > 0 && (HOMES[b.kind] || b.kind === 'guild' || b.kind === 'tower' || b.kind === 'barn'))
  // Crystals light up the depths of the cave.
  const crystals = LANDS[state.place].deposits.filter((d) => d.good === 'crystal' && DIRS.some((dir) => state.rock[tileIndex(neighbour(d, dir))] === 0))
  return [...lanterns, ...crystals.map((d) => ({ x: d.x + 0.5, y: 1.2, z: d.y + 1 })), ...homes.map((b) => (b.kind === 'tower' ? { x: b.x + 0.5, y: 2.2, z: b.y + 1.2 } : { x: b.x + 1, y: 0.9, z: b.y + 2.4 }))]
}
