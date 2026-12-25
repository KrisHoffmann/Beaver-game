import { random } from './random'

export type Effect = 'work' | 'tower' | 'guard' | 'wall' | 'canal' | 'carry' | 'reward' | 'cook' | 'growth' | 'calm'
export type Rarity = 'common' | 'rare' | 'legendary'
export interface Charm {
  rarity: Rarity
  /** Nights won until it fades, or null when it lasts forever. */
  nights: number | null
  /** 0.1 means 10% better. For `carry` it is extra goods per trip. */
  effects: Partial<Record<Effect, number>>
}

const card = (rarity: Rarity, nights: number | null, effects: Charm['effects']): Charm => ({ rarity, nights, effects })
/** Names and descriptions are in the interface. */
export const CHARMS = {
  busy: card('common', 5, { work: 0.1 }),
  aim: card('common', 5, { tower: 0.15 }),
  brave: card('common', 5, { guard: 0.15 }),
  mortar: card('common', 5, { wall: 0.3 }),
  current: card('common', 5, { canal: 0.25 }),
  spoils: card('common', 5, { reward: 0.3 }),
  spring: card('common', 5, { growth: 0.4 }),
  recipe: card('common', 5, { cook: 0.5 }),
  baskets: card('rare', null, { carry: 1 }),
  whetstone: card('rare', null, { work: 0.08 }),
  watch: card('rare', null, { tower: 0.12, guard: 0.12 }),
  masonry: card('rare', null, { wall: 0.35 }),
  frenzy: card('rare', 3, { work: 0.35 }),
  moonlight: card('rare', null, { calm: 0.1 }),
  golden: card('legendary', null, { work: 0.2, carry: 1 }),
  fortress: card('legendary', null, { tower: 0.25, guard: 0.25, wall: 0.5 }),
  river: card('legendary', null, { canal: 0.5, growth: 0.5, reward: 0.5 }),
} satisfies Record<string, Charm> as Record<string, Charm>
export type CharmId = string

const WEIGHT: Record<Rarity, number> = { common: 10, rare: 4, legendary: 1 }

/** Three different cards. Better ones turn up more often as the nights get harder. */
export function drawCards(draft: { seed: number }, nights: number): CharmId[] {
  const luck = Math.min(3, nights / 10)
  const cards: CharmId[] = []
  while (cards.length < 3) {
    const left = Object.keys(CHARMS).filter((id) => !cards.includes(id))
    const weight = (id: CharmId) => WEIGHT[CHARMS[id]!.rarity] * (CHARMS[id]!.rarity === 'common' ? 1 : 1 + luck)
    let roll = random(draft) * left.reduce((sum, id) => sum + weight(id), 0)
    cards.push(left.find((id) => (roll -= weight(id)) < 0) ?? left[0]!)
  }
  return cards
}
