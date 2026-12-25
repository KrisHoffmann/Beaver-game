import type { Amounts, Dish } from './goods'

// Every tunable number lives here, except building costs (catalog.ts). All values are first guesses.
export const BALANCE = {
  startStock: { log: 14, stone: 4 } as Amounts,
  /** Simulation step. Small enough for smooth movement on screen. */
  stepMs: 25,
  /** Longest gap replayed step by step. Longer absences are estimated from a sample this long. */
  replayMs: 60_000,
  /** After this many samples away, all building work is considered finished. */
  sitesDoneAfterSamples: 5,

  /** Canal speed in tiles per second: base plus a bonus per dam level. */
  canalSpeedBase: 1.2,
  canalSpeedPerLevel: 0.3,
  /** Size of the watered land below the dam, per dam level: half the width, and the depth. */
  waterWidth: [11, 16, 26],
  waterDepth: [12, 17, 34],
  /** Watered land lost per open leak. It never shrinks below dam level 1. */
  leakLoss: 1.5,

  /** Leaks start at dam level 2, so the first minutes stay calm. */
  leakFromDamLevel: 2,
  leakEverySeconds: [60, 60, 45],
  maxLeaks: 3,
  repairSeconds: 5,
  damCosts: [{ plank: 10, stone: 15 }, { plank: 40, stone: 50, log: 30 }] as Amounts[],

  walkSpeed: 1.7,
  /** Walking on a path is faster. */
  pathBonus: 1.5,
  chopSeconds: 4,
  mineSeconds: 5,
  buildSeconds: 3,
  /** Goods carried per trip, and extra per outfit tier. */
  carry: 3,
  carryPerTier: 1,
  /** Extra work speed per outfit tier above the first. */
  speedPerTier: 0.3,
  /** Work speed in one's own trade. */
  tradeBonus: 1.4,
  /** Seconds before a felled tree has grown back. */
  treeRegrowSeconds: 75,
  /** Building trips to the barn: base plus extra per level. */
  tripsBase: 2,
  tripsPerLevel: 1,

  /** Seconds of work per item in a machine, and the speed gained per building level. */
  workSeconds: { nursery: 3, sawmill: 2.2, holt: 3.5, berries: 3 },
  machineSpeedPerLevel: 0.5,
  /** Finished items a building holds before it pauses. */
  outputBuffer: 3,
  /** Logs that can wait in front of a sawmill. */
  sawInputBuffer: 5,
  /** Other goods that can queue inside a sawmill on their way through. */
  passBuffer: 3,
  /** Storage per good, per barn level. */
  barnSpace: [60, 120, 240],

  /** The otter moves in once the pond is this deep. */
  otterFromDamLevel: 2,
  recipes: {
    pie: { needs: { fish: 3, berry: 3 }, seconds: 12 },
    jam: { needs: { berry: 5 }, seconds: 8 },
  } as Record<Dish, { needs: Amounts; seconds: number }>,
  maxHearts: 5,
  /** Extra canal speed (tiles per second) per otter heart. */
  otterSpeedPerHeart: 0.25,
  /** Extra work speed of all beavers per village heart. */
  villageSpeedPerHeart: 0.08,
}
