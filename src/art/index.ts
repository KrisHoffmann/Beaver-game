import { animals } from './animals'
import { buildings } from './buildings'
import { goods } from './goods'
import { icons } from './icons'
import { nature } from './nature'

export const ART = { ...animals, ...buildings, ...goods, ...nature }
export type ArtName = keyof typeof ART
export { animals, goods, icons }
export { dataUri, type Art } from './svg'
