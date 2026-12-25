import type { Job } from '../sim/beaver'
import type { BuildingKind, DecorKind } from '../sim/catalog'
import type { Good } from '../sim/goods'

export const GOOD_NAMES: Record<Good, string> = {
  log: 'Logs', plank: 'Planks', stone: 'Stone', fish: 'Fish', berry: 'Berries', pie: 'Fish pie', jam: 'Berry jam',
}
export const BUILDING_WORDS: Record<BuildingKind, { name: string; about: string }> = {
  lodge: { name: 'Beaver lodge', about: 'Home of a beaver family. Every level makes the family bigger or stronger.' },
  barn: { name: 'Barn', about: 'Beavers and canals bring everything here.' },
  sawmill: { name: 'Sawmill', about: 'Saws logs into planks. Needs a canal in and a canal out.' },
  nursery: { name: 'Tree nursery', about: 'Grows logs. Dig a canal from here to a sawmill or barn.' },
  berries: { name: 'Berry garden', about: 'Grows berries for the kitchen.' },
  kitchen: { name: 'Kitchen', about: 'Cooks with goods from the barn. No canal needed.' },
  tower: { name: 'Watchtower', about: 'Throws stones at foxes that come close. Works anywhere, also on dry land.' },
  holt: { name: 'Otter holt', about: 'A cosy burrow near the lake.' },
}
/** What the next lodge level brings, starting with level 2. */
export const LODGE_NEXT = [
  'A baby beaver is born.',
  'Leather gear: your beaver gets stronger.',
  'The little one grows up and starts to work. A new baby arrives.',
  'A watchtower and golden armour, and the whole family works.',
]
export const DECOR_WORDS: Record<DecorKind, { name: string; about: string }> = {
  path: { name: 'Stone path', about: 'Beavers walk faster on it.' },
  fence: { name: 'Fence', about: 'Foxes have to bite through it. Beavers walk around it.' },
  wall: { name: 'Stone wall', about: 'Four times as strong as a fence.' },
  gate: { name: 'Gate', about: 'Lets beavers through a wall, but not foxes.' },
  lantern: { name: 'Lantern', about: 'A warm light.' },
  flowers: { name: 'Flower bed', about: 'Just pretty.' },
}
export const JOB_WORDS: Record<Job, { name: string; about: string }> = {
  helper: { name: 'Helper', about: 'Does a bit of everything' },
  builder: { name: 'Builder', about: 'Builds and repairs faster' },
  lumberjack: { name: 'Woodcutter', about: 'Only fells trees, faster' },
  guard: { name: 'Guard', about: 'Fights foxes, does no other work' },
  miner: { name: 'Miner', about: 'Only cuts stone, faster' },
}
