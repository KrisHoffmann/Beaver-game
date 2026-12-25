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

  /** Night raids. The player decides when night falls; nothing is ever stolen while away. */
  raid: {
    /** Foxes in the first night, and extra per night survived. */
    foxes: 2,
    foxesPerNight: 1,
    mostFoxes: 16,
    health: 5,
    /** Health grows by this factor every night, so defence has to keep growing too. */
    healthGrowth: 1.12,
    /** Every so many nights a chief leads the pack. */
    chiefEvery: 5,
    chiefHealth: 5,
    secondsBetween: 1.6,
    secondsLessPerNight: 0.06,
    leastBetween: 0.6,
    speed: 1.7,
    /** Canals slow foxes down, so they work as a moat. */
    swimSpeed: 0.5,
    biteSeconds: 0.6,
    stealSeconds: 2.5,
    loot: 6,
    /** Share of the foxes that must be chased off to win the night. */
    winShare: 0.6,
    reward: { plank: 6, stone: 8 } as Amounts,
    rewardPerNight: { plank: 2, stone: 3 } as Amounts,
  },
  guard: { damage: 2, damagePerTier: 1.2, seconds: 0.8, reach: 1.5, speed: 1.35, bruises: 5, bruisesPerTier: 2, dizzySeconds: 7 },
  tower: { damage: [2, 3.5, 6], range: [4.5, 5.5, 6.5], seconds: 1.2, flightSeconds: 0.35 },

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
