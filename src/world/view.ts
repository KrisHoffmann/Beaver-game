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
export const linear = (hex: number): [number, number, number] => new Color(hex).toArray() as [number, number, number]
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
