/** Goods that float through canals. */
export type RawGood = 'log' | 'plank' | 'fish' | 'berry' | 'clam' | 'iron' | 'crate' | 'tool' | 'wheel'
/** Dishes are made in the kitchen and only exist in storage. */
export type Dish = 'pie' | 'jam' | 'stew'
export type Ore = 'stone' | 'iron' | 'gold' | 'crystal'
export type Good = RawGood | Ore | 'herb' | Dish
export type Amounts = Partial<Record<Good, number>>
/** Friendship: the whole village shares one row of hearts. */
export type Friend = 'village' | 'otter' | 'walrus'

export const RAW_GOODS: readonly RawGood[] = ['log', 'plank', 'fish', 'berry', 'clam', 'iron', 'crate', 'tool', 'wheel']
export const ORES: readonly Ore[] = ['stone', 'iron', 'gold', 'crystal']
export const DISHES: readonly Dish[] = ['pie', 'jam', 'stew']
export const GOODS: readonly Good[] = ['log', 'plank', 'stone', 'herb', 'fish', 'berry', 'iron', 'gold', 'crystal', 'crate', 'tool', 'wheel', 'clam', 'pie', 'jam', 'stew']
export const FRIENDS: readonly Friend[] = ['village', 'otter', 'walrus']
export const FAVOURITE: Record<Friend, Dish> = { village: 'jam', otter: 'pie', walrus: 'stew' }

export const emptyStock = (): Record<Good, number> => Object.fromEntries(GOODS.map((g) => [g, 0])) as Record<Good, number>
