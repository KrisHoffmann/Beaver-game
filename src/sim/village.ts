import { energy } from './hunger'
import { BALANCE } from './balance'
import { canPay, pay, type BaseState } from './base'
import { JOBS, type Beaver, type Job } from './beaver'
import { CHARMS, type CharmId, type Effect } from './charms'
import type { Species } from './catalog'
import type { Amounts, Friend, Ore } from './goods'

/** Everything that all places have in common. Whoever changes it raises `turn`, so the others can follow. */
export interface Shared {
  turn: number
  /** Level per guild, from the guild hall. */
  guilds: Record<Trade, number>
  /** Active charms. `left` counts nights won until it fades; null lasts forever. */
  charms: { id: CharmId; left: number | null }[]
  /** Cards to choose from after a chief was beaten. */
  offer: CharmId[] | null
  /** Floors of the colony lighthouse, which help every member. */
  colony: number
}
export type Trade = Exclude<Job, 'helper'>
export const TRADES = JOBS.filter((j): j is Trade => j !== 'helper')

export const newShared = (): Shared => ({ turn: 0, guilds: Object.fromEntries(TRADES.map((t) => [t, 0])) as Shared['guilds'], charms: [], offer: null, colony: 0 })

/** What each kind of animal is naturally good at. */
export const TALENTS: Record<Species, Partial<Record<Trade, number>>> = {
  beaver: { lumberjack: 1.3, builder: 1.15 },
  mole: { miner: 1.5 },
  yak: { gatherer: 1.6 },
  bear: { guard: 1.7 },
}

/** Rank 0 to 4: practice makes a specialist. */
export const rankOf = (practice: number): number => BALANCE.skill.ranks.filter((n) => practice >= n).length
export const rankBoost = (rank: number): number => (rank ? BALANCE.skill.boosts[rank - 1]! : 0)

export const bonus = (state: { shared: Shared }, effect: Effect): number =>
  state.shared.charms.reduce((sum, c) => sum + (CHARMS[c.id]!.effects[effect] ?? 0), 0)

/** What the hearts of a friend are worth. A full row is a feast and counts for more. */
export const heartPower = ({ hearts }: Pick<BaseState, 'hearts'>, friend: Friend): number =>
  hearts[friend] + (hearts[friend] >= BALANCE.maxHearts ? BALANCE.feastHearts : 0)

/** How fast or strong an animal is in a trade, all things together. */
export function workSpeed(state: BaseState, beaver: Beaver, trade: Trade): number {
  const tier = 1 + BALANCE.speedPerTier * (beaver.tier - 1)
  const village = 1 + BALANCE.villageSpeedPerHeart * heartPower(state, 'village') + bonus(state, 'work') + BALANCE.colony.perStage * state.shared.colony
  const own = (beaver.job === trade ? BALANCE.tradeBonus : 1) * (TALENTS[beaver.species][trade] ?? 1)
  return energy(beaver) * tier * village * own * (1 + rankBoost(rankOf(beaver.practice[trade] ?? 0)) + state.shared.guilds[trade] * BALANCE.guild.perLevel)
}

/** Seconds of work to cut one load of ore, for a miner with this much practice. */
export const oreSeconds = (ore: Ore, practice = 0): number =>
  BALANCE.mineSeconds[ore] * (1 + BALANCE.slowPerMissingRank * Math.max(0, BALANCE.oreRank[ore] - rankOf(practice)))

export const defence = (state: BaseState): number =>
  1 + BALANCE.defencePerHeart * heartPower(state, 'walrus') + (state.link?.kind === 'road' ? BALANCE.outpost.roadDefence : 0)

/** Mutates the beaver. */
export function practise(beaver: Beaver, trade: Trade, amount: number): void {
  beaver.practice[trade] = (beaver.practice[trade] ?? 0) + amount
}

const members = (state: BaseState, job: Job) => state.beavers.filter((b) => b.grown && !b.guest && b.job === job)

/** Move one animal into a guild (from the helpers) or out of it. Picks who fits best. */
export function staffGuild(state: BaseState, trade: Trade, change: 1 | -1): BaseState {
  const skill = (b: Beaver) => (TALENTS[b.species][trade] ?? 1) * (1 + rankBoost(rankOf(b.practice[trade] ?? 0))) + (b.practice[trade] ?? 0) / 1e6
  const sorted = members(state, change > 0 ? 'helper' : trade).sort((a, b) => (skill(b) - skill(a)) * change)
  const chosen = sorted[0]
  if (!chosen) return state
  const job = change > 0 ? trade : 'helper'
  return { ...state, beavers: state.beavers.map((b) => (b === chosen ? { ...b, job, task: null, path: [], work: 0, rest: 0 } : b)) }
}

export const hallLevel = (state: BaseState): number => state.buildings.find((b) => b.kind === 'guild')?.level ?? 0
export const guildMost = (state: BaseState): number => Math.min(BALANCE.guild.most, hallLevel(state) * BALANCE.guild.levelsPerHall)

const PAID_WITH: Record<Trade, 'herb' | 'iron' | 'plank' | 'stone'> = { builder: 'plank', lumberjack: 'herb', miner: 'iron', gatherer: 'herb', guard: 'iron' }
/** Cost of the next guild level. Better levels need goods from further away. */
export function guildCost(state: BaseState, trade: Trade): Amounts | null {
  const level = state.shared.guilds[trade]
  if (level >= BALANCE.guild.most) return null
  const cost: Amounts = { [PAID_WITH[trade]]: 15 * (level + 1), stone: 20 * (level + 1) }
  if (level >= 2) cost.gold = 10 * (level - 1)
  if (level >= 4) cost.crystal = 10 * (level - 3)
  return cost
}
export function raiseGuild(state: BaseState, trade: Trade): BaseState {
  const cost = guildCost(state, trade)
  if (!cost || state.shared.guilds[trade] >= guildMost(state) || !canPay(state, cost)) return state
  const { shared } = state
  return { ...pay(state, cost), shared: { ...shared, turn: shared.turn + 1, guilds: { ...shared.guilds, [trade]: shared.guilds[trade] + 1 } } }
}

export function chooseCharm(state: BaseState, id: CharmId): BaseState {
  const { shared } = state
  if (!shared.offer?.includes(id)) return state
  return { ...state, shared: { ...shared, turn: shared.turn + 1, offer: null, charms: [...shared.charms, { id, left: CHARMS[id]!.nights }] } }
}
