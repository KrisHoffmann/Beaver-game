import { Color, MeshLambertMaterial, FrontSide } from 'three'
import type { Tile } from '../sim/map'

/** One tile is one unit in the world: x to the right, z down the map, y up. */
export interface Spot {
  x: number
  y: number
  z: number
}
export const BLOCK = 0.1
export const WATER_Y = -0.07
export const FLOOR_Y = -0.3

export const centre = ({ x, y }: Tile): { x: number; z: number } => ({ x: x + 0.5, z: y + 0.5 })
/** Shared by everything made of blocks. */
export const blocks = new MeshLambertMaterial({ vertexColors: true, shadowSide: FrontSide })
/** 0 by day, 1 at night: windows and lanterns light up. */
export const dusk = { value: 0 }
blocks.onBeforeCompile = (shader) => {
  shader.uniforms.dusk = dusk
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float dusk;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat lit = step(.62, vColor.r) * step(.33, vColor.g) * step(vColor.b, .2);\ntotalEmissiveRadiance += vColor.rgb * lit * dusk * 1.6;')
}
/** The season outside: snow on everything that faces up, and leaves that turn. Both go from 0 to 1. */
export const weather = { snow: { value: 0 }, autumn: { value: 0 } }
type Shader = Parameters<MeshLambertMaterial['onBeforeCompile']>[0]
function season(shader: Shader, leaves: number): void {
  shader.uniforms.leaves = { value: leaves }
  shader.uniforms.snow = weather.snow
  shader.uniforms.autumn = weather.autumn
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normal.y;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float snow; uniform float autumn; uniform float leaves; varying float vUp;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      float leafy = smoothstep(.0, .06, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
      float tone = dot(diffuseColor.rgb, vec3(.3, .6, .1));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(2.3, .95, .22) * tone, leafy * autumn * leaves);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .87, .93) * (.82 + tone * .5), snow * smoothstep(.5, .9, vUp) * .86);`)
}
/** Let a material change with the seasons. `leaves` is how much green turns in autumn: trees more than grass. */
export function weathered(material: MeshLambertMaterial, leaves = 0.62): MeshLambertMaterial {
  const before = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    season(shader, leaves)
  }
  const own = before.toString().length
  material.customProgramCacheKey = () => `season${own}`
  return material
}
/** Like `blocks`, for what stands outside all year: trees, houses and walls. */
export const outdoors = new MeshLambertMaterial({ vertexColors: true, shadowSide: FrontSide })
outdoors.onBeforeCompile = blocks.onBeforeCompile
weathered(outdoors)
export const linear = (hex: number): [number, number, number] => new Color(hex).toArray() as [number, number, number]
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
