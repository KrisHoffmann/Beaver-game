/** Goods that float through canals. */
export type RawGood = 'log' | 'plank' | 'fish' | 'berry'
/** Dishes are made in the kitchen and only exist in storage. */
export type Dish = 'pie' | 'jam'
export type Good = RawGood | Dish
export type Animal = 'beaver' | 'otter'
export type Amounts = Partial<Record<Good, number>>

export const RAW_GOODS: readonly RawGood[] = ['log', 'plank', 'fish', 'berry']
export const DISHES: readonly Dish[] = ['pie', 'jam']
export const GOODS: readonly Good[] = [...RAW_GOODS, ...DISHES]
export const ANIMALS: readonly Animal[] = ['beaver', 'otter']

export const FAVOURITE: Record<Animal, Dish> = { beaver: 'jam', otter: 'pie' }

export const emptyStock = (): Record<Good, number> => ({ log: 0, plank: 0, fish: 0, berry: 0, pie: 0, jam: 0 })
