import { BALANCE } from './balance'
import type { BaseState } from './base'

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season = (typeof SEASONS)[number]
const S = BALANCE.season

/** The year starts turning once the village has grown a little. It only passes while somebody plays. */
export const hasSeasons = (state: Pick<BaseState, 'place' | 'damLevel'>): boolean => state.place === 'valley' && state.damLevel >= S.fromDamLevel
export const seasonOf = (state: Pick<BaseState, 'place' | 'damLevel' | 'calendar'>): Season =>
  hasSeasons(state) ? SEASONS[Math.floor(state.calendar / S.seconds) % 4]! : 'summer'
export const secondsLeft = ({ calendar }: Pick<BaseState, 'calendar'>): number => S.seconds - (calendar % S.seconds)

/** How fast nurseries and gardens grow. */
export const farmPace = (state: BaseState): number => S.farm[seasonOf(state)]
export const appetite = (state: BaseState): number => S.appetite[seasonOf(state)]

/** Mutates the draft. */
export function stepSeason(draft: BaseState, seconds: number): void {
  if (hasSeasons(draft)) draft.calendar = (draft.calendar + seconds) % (S.seconds * 4)
}
