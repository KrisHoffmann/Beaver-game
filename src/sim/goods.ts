/** Goods that float through canals. */
export type RawGood = 'log' | 'plank' | 'fish' | 'berry'
/** Dishes are made in the kitchen and only exist in storage. */
export type Dish = 'pie' | 'jam'
export type Good = RawGood | 'stone' | Dish
export type Amounts = Partial<Record<Good, number>>
/** Friendship: the whole beaver village shares one row of hearts. */
export type Friend = 'village' | 'otter'

export const RAW_GOODS: readonly RawGood[] = ['log', 'plank', 'fish', 'berry']
export const DISHES: readonly Dish[] = ['pie', 'jam']
export const GOODS: readonly Good[] = ['log', 'plank', 'stone', 'fish', 'berry', 'pie', 'jam']
export const FRIENDS: readonly Friend[] = ['village', 'otter']
export const FAVOURITE: Record<Friend, Dish> = { village: 'jam', otter: 'pie' }

export const emptyStock = (): Record<Good, number> => ({ log: 0, plank: 0, stone: 0, fish: 0, berry: 0, pie: 0, jam: 0 })
