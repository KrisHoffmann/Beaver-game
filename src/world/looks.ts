import type { PlaceId } from '../sim/lands'
import { linear } from './view'

type Shades = readonly [number, number, number][]
export interface Look {
  /** Ground with and without water, dug soil, and cliffs. */
  wet: Shades
  dry: Shades
  soil: Shades
  rock: Shades
  /** Tops of the hills around the map. */
  hill: Shades
  lake: number
  trunks: [number, number, number, number]
  crest: [number, number]
  sun: number
  sky: number
  mist: number
  /** 0 is a bright day, 1 is night. */
  dark: number
}
const shades = (...hex: number[]): Shades => hex.map(linear)

const valley: Look = {
  wet: shades(0x5a7236, 0x627b39, 0x6a833d, 0x748c44), dry: shades(0x9a8a4c, 0xa39252, 0xab9a5a, 0xb3a263),
  soil: shades(0x7b5a3a, 0x6d4f33, 0x85633f), rock: shades(0x7d7a74, 0x6f6c67, 0x8b877f), hill: shades(0x5a7236, 0x627b39, 0x6a833d, 0x748c44),
  lake: 0x2b6d85, trunks: [0x8a5f3b, 0x7a5232, 0x936743, 0x6b4a2f], crest: [0x6d8a3c, 0x7a5a3a], sun: 0xffe0ad, sky: 0xcfdfe8, mist: 0x8fa8a0, dark: 0,
}
export const LOOKS: Record<PlaceId, Look> = {
  valley,
  cave: {
    wet: shades(0x4a5a4c, 0x52634f, 0x5b6d52, 0x647a58), dry: shades(0x5f5850, 0x675f56, 0x6f665c, 0x776e63),
    soil: shades(0x4a4038, 0x423932, 0x52473e), rock: shades(0x77706c, 0x6b6562, 0x837b76), hill: shades(0x55504f, 0x5b5655, 0x625c5a, 0x686260),
    lake: 0x1f5f6b, trunks: [0x6a6863, 0x5d5b57, 0x77746e, 0x54524f], crest: [0x647a58, 0x5f5850], sun: 0xd8c8a8, sky: 0x9aa8c0, mist: 0x25242c, dark: 0.4,
  },
  snow: {
    wet: shades(0xdfe7ea, 0xe6edef, 0xecf2f3, 0xf3f7f7), dry: shades(0xb4c2ca, 0xbcc9d0, 0xc4d0d6, 0xccd7dc),
    soil: shades(0x7d8f9c, 0x72838f, 0x8899a5), rock: shades(0x7f8b96, 0x73808b, 0x8b97a2), hill: shades(0xd5dfe3, 0xdde6e9, 0xe5ecee, 0xedf2f3),
    lake: 0x4a8fae, trunks: [0x9cc4d4, 0x8ab4c6, 0xaed2df, 0x7ca8bb], crest: [0xeef4f5, 0xd5e2e7], sun: 0xffeedd, sky: 0xd5e4f2, mist: 0xc3d3dc, dark: 0,
  },
}
