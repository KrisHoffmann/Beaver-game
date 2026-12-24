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
  hutCosts: [12, 30],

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
