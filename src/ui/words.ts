import type { Job } from '../sim/beaver'
import type { Trade } from '../sim/village'
import type { PlaceId } from '../sim/lands'
import type { BuildingKind, DecorKind, Species } from '../sim/catalog'
import type { Good } from '../sim/goods'

export const GOOD_NAMES: Record<Good, string> = {
  log: 'Logs', plank: 'Planks', stone: 'Stone', fish: 'Fish', berry: 'Berries', pie: 'Fish pie', jam: 'Berry jam',
  iron: 'Iron', gold: 'Gold', crystal: 'Crystal', herb: 'Herbs', clam: 'Clams', crate: 'Crates', tool: 'Tools', wheel: 'Wheels', stew: 'Clam stew',
}
export const BUILDING_WORDS: Record<BuildingKind, { name: string; about: string }> = {
  lodge: { name: 'Beaver lodge', about: 'Home of a beaver family. Every level makes the family bigger or stronger.' },
  barn: { name: 'Barn', about: 'Beavers and canals bring everything here.' },
  sawmill: { name: 'Sawmill', about: 'Saws logs into planks. Needs a canal in and a canal out.' },
  nursery: { name: 'Tree nursery', about: 'Grows logs. Dig a canal from here to a sawmill or barn.' },
  berries: { name: 'Berry garden', about: 'Grows berries for the kitchen.' },
  kitchen: { name: 'Kitchen', about: 'Cooks with goods from the barn. No canal needed.' },
  tower: { name: 'Watchtower', about: 'Throws stones at raiders that come close. Works anywhere, also on dry land.' },
  hive: { name: 'Beehive', about: 'Angry bees slow down every raider that comes near. Put it next to a watchtower or a wall.' },
  catapult: { name: 'Catapult', about: 'Throws big stones very far, and hits everybody around. It takes a while to load.' },
  beacon: { name: 'Signal fire', about: 'Watchtowers and catapults inside its circle aim better and hit harder.' },
  guild: { name: 'Guild hall', about: 'Teaches whole guilds. Every guild level works for all their members, in every place.' },
  burrow: { name: 'Mole burrow', about: 'Home of a mole family. Moles are born miners.' },
  stable: { name: 'Yak stable', about: 'Home of a yak family. Yaks find herbs quickly and carry more.' },
  den: { name: 'Bear den', about: 'Home of a polar bear family. Bears are the strongest guards.' },
  walrus: { name: 'Wally’s rock', about: 'Wally the walrus dives for clams. Dig a canal from here to the barn.' },
  workshop: { name: 'Workshop', about: 'Builds crates out of planks. Let a canal bring them here from a sawmill or a dock.' },
  smithy: { name: 'Smithy', about: 'Forges tools out of iron and logs. It needs both, so bring two canals here, or mix them on one.' },
  wheelwright: { name: 'Wheelwright', about: 'Puts wheels together from crates and tools. The end of a long line.' },
  dock: { name: 'Loading dock', about: 'Lifts goods out of the barn and sets them afloat. You choose what it ships.' },
  holt: { name: 'Otter holt', about: 'A cosy burrow near the lake.' },
}
/** What the next lodge level brings, starting with level 2. */
export const LODGE_NEXT = [
  'A baby is born.',
  'Leather gear: the parent gets stronger.',
  'The little one grows up and starts to work. A new baby arrives.',
  'Golden armour, and one more baby.',
  'A second champion in golden armour joins the family.',
]
export const DECOR_WORDS: Record<DecorKind, { name: string; about: string }> = {
  path: { name: 'Stone path', about: 'Beavers walk faster on it.' },
  fence: { name: 'Fence', about: 'Raiders have to bite through it. Beavers walk around it.' },
  wall: { name: 'Stone wall', about: 'Four times as strong as a fence.' },
  ironwall: { name: 'Iron wall', about: 'Far stronger than stone.' },
  crystalwall: { name: 'Crystal wall', about: 'The strongest wall there is.' },
  irongate: { name: 'Iron gate', about: 'A gate that holds much longer.' },
  gate: { name: 'Gate', about: 'Lets beavers through a wall, but not raiders.' },
  lantern: { name: 'Lantern', about: 'A warm light.' },
  flowers: { name: 'Flower bed', about: 'Just pretty.' },
}
export const JOB_WORDS: Record<Job, { name: string; about: string }> = {
  helper: { name: 'Helper', about: 'Does a bit of everything' },
  builder: { name: 'Builder', about: 'Builds and repairs faster' },
  lumberjack: { name: 'Woodcutter', about: 'Only fells trees, faster' },
  guard: { name: 'Guard', about: 'Fights raiders, does no other work' },
  miner: { name: 'Miner', about: 'Digs rock and cuts the ore you have least of. Iron, gold and crystal ask for rank 1, 2 and 3' },
  gatherer: { name: 'Gatherer', about: 'Only picks herbs, faster' },
}
export const GUILD_WORDS: Record<Trade, string> = {
  builder: 'Builders', lumberjack: 'Woodcutters', miner: 'Miners', gatherer: 'Gatherers', guard: 'The watch',
}
/** Rank 0 to 4 in a trade. */
export const RANKS = ['Beginner', 'Skilled', 'Expert', 'Master', 'Legendary']
export const SPECIES_WORDS: Record<Species, { name: string; talent: string }> = {
  beaver: { name: 'Beaver', talent: 'Born woodcutter, and a good builder.' },
  mole: { name: 'Mole', talent: 'Born miner.' },
  yak: { name: 'Yak', talent: 'Born gatherer that carries 2 more.' },
  bear: { name: 'Polar bear', talent: 'Born guard that can take a beating.' },
}
export const PLACE_WORDS: Record<PlaceId, { name: string; about: string; pic: string; raider: string; chief: string; raiders: string }> = {
  valley: { name: 'Beaver valley', about: 'Home.', pic: 'lodge3', raider: 'raider-valley-0', chief: 'raider-valley-1', raiders: 'Foxes' },
  cave: { name: 'Deep cave', about: 'Moles, iron, gold and crystal. The deeper you dig, the better the ore, and the more ways in for the crawlers.', pic: 'burrow2', raider: 'raider-cave-0', chief: 'raider-cave-1', raiders: 'Crawlers' },
  snow: { name: 'Snow outpost', about: 'Yaks, polar bears, a walrus, gold and herbs. The wolves here are far stronger than foxes.', pic: 'den2', raider: 'raider-snow-0', chief: 'raider-snow-1', raiders: 'Wolves' },
}
export const CHARM_WORDS: Record<string, { name: string; about: string; pic: string }> = {
  busy: { name: 'Busy paws', about: 'All animals work 10% faster', pic: 'beaver-builder-1-1' },
  aim: { name: 'Steady aim', about: 'Watchtowers hit 15% harder', pic: 'tower1' },
  brave: { name: 'Brave hearts', about: 'Guards hit 15% harder', pic: 'beaver-guard-1-1' },
  mortar: { name: 'Fresh mortar', about: 'Walls are 30% stronger', pic: 'wall' },
  current: { name: 'Strong current', about: 'Canals flow 25% faster', pic: 'dig' },
  spoils: { name: 'Rich spoils', about: '30% more reward after a raid', pic: 'barn1' },
  spring: { name: 'Early spring', about: 'Trees and herbs grow back 40% faster', pic: 'nursery1' },
  recipe: { name: 'Family recipe', about: 'The kitchen cooks 50% faster', pic: 'pie' },
  baskets: { name: 'Big baskets', about: 'Everybody carries 1 more', pic: 'herb' },
  whetstone: { name: 'Whetstone', about: 'All animals work 8% faster', pic: 'iron' },
  watch: { name: 'Night watch', about: 'Guards and towers hit 12% harder', pic: 'tower3' },
  masonry: { name: 'Old masonry', about: 'Walls are 35% stronger', pic: 'gate' },
  frenzy: { name: 'Work frenzy', about: 'All animals work 35% faster', pic: 'beaver-lumberjack-2-1' },
  moonlight: { name: 'Bright moonlight', about: 'Raiders are 10% weaker', pic: 'lantern' },
  golden: { name: 'Golden paws', about: 'Everybody works 20% faster and carries 1 more', pic: 'beaver-builder-3-1' },
  fortress: { name: 'Fortress', about: 'Guards and towers hit 25% harder, walls are 50% stronger', pic: 'tower4' },
  river: { name: 'Spirit of the river', about: 'Canals, growth and raid rewards are 50% better', pic: 'crystal' },
}
