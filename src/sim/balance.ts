import type { Amounts, Dish } from './goods'

// Every tunable number lives here. All values are first guesses, not balanced yet.
export const BALANCE = {
  /** Simulation step. Small enough for logs to move smoothly on screen. */
  stepMs: 25,
  /** Longest gap replayed step by step. Longer absences are estimated from a sample this long. */
  replayMs: 60_000,

  /** Canal speed in tiles per second: base plus a bonus per dam level. */
  canalSpeedBase: 1.2,
  canalSpeedPerLevel: 0.3,
  /** Rows below the dam that get water, per dam level. */
  canalReach: [5, 7, 9],

  /** Leaks start at dam level 2, so the first minutes stay calm. */
  leakFromDamLevel: 2,
  /** Seconds between leaks, per dam level. */
  leakEverySeconds: [50, 50, 35],
  maxLeaks: 3,
  /** Canal rows lost per open leak, and the reach that always remains. */
  leakRows: 1,
  minReach: 5,

  /** Repair beaver, per hut level. */
  beaverSpeed: [1, 1.5, 2.2],
  repairSeconds: [6, 4, 2.5],
  hutCosts: [{ plank: 12 }, { plank: 30 }] as Amounts[],

  /** Seconds of work per item. */
  workSeconds: { trees: 2.5, sawmill: 2, otter: 3.5, berries: 3 },
  /** Finished items a building holds before it pauses. */
  outputBuffer: 3,
  /** Logs that can wait in front of a sawmill. */
  sawInputBuffer: 5,
  /** Other goods that can queue inside a sawmill on their way through. */
  passBuffer: 3,
  storageCap: 60,

  /** Cost to reach dam level 2, then 3. */
  damCosts: [{ plank: 8 }, { plank: 20, log: 15 }] as Amounts[],

  /** The otter moves in once the pond is this deep. */
  otterFromDamLevel: 2,
  kitchenCost: { plank: 10 } as Amounts,
  recipes: {
    pie: { needs: { fish: 3, berry: 3 }, seconds: 12 },
    jam: { needs: { berry: 5 }, seconds: 8 },
  } as Record<Dish, { needs: Amounts; seconds: number }>,

  maxHearts: 5,
  /** Extra canal speed (tiles per second) per otter heart. */
  otterSpeedPerHeart: 0.25,
  /** Share of the repair time saved per beaver heart. */
  beaverRepairPerHeart: 0.1,
} as const
