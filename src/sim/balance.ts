// Every tunable number lives here. All values are first guesses, not balanced yet.
export const BALANCE = {
  /** Simulation step. Small enough for logs to move smoothly on screen. */
  stepMs: 25,
  /** Longest gap that is replayed step by step; anything beyond it is skipped for now. */
  maxCatchUpMs: 60_000,

  /** Canal speed in tiles per second: base plus a bonus per dam level. */
  canalSpeedBase: 1.2,
  canalSpeedPerLevel: 0.3,
  /** Rows below the dam that get water, per dam level. */
  canalReach: [5, 7, 9],

  treeSeconds: 2.5,
  sawSeconds: 2,
  /** Finished items a building holds before it pauses. */
  outputBuffer: 3,
  /** Logs that can wait in front of a sawmill. */
  sawInputBuffer: 5,
  storageCap: 60,

  /** Cost to reach dam level 2, then 3. */
  damCosts: [
    { planks: 8, logs: 0 },
    { planks: 20, logs: 15 },
  ],
} as const
