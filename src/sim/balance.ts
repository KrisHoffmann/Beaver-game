import type { BuildingKind } from './catalog'
import type { Amounts, Dish, Good, Ore, RawGood } from './goods'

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
  waterWidth: [11, 16, 26, 30, 34, 40, 44, 48, 52],
  waterDepth: [12, 17, 34, 38, 42, 46, 50, 54, 58],
  /** Watered land lost per open leak. It never shrinks below dam level 1. */
  leakLoss: 1.5,

  /** Leaks start at dam level 2, so the first minutes stay calm. */
  leakFromDamLevel: 2,
  leakEverySeconds: [60, 60, 45, 45, 40, 40, 40, 35, 35],
  maxLeaks: 3,
  repairSeconds: 5,
  /**
   * There are no waiting times: a higher level simply takes more farming. Measured with real players, one connected
   * tree farm gave 20 planks a minute, which filled every barn within minutes. It is half of that now. Still, planks alone never slow a good village down. Storage and ore do.
   */
  damCosts: [
    { plank: 10, stone: 15 },
    { log: 150, plank: 220, stone: 200 },
    { plank: 1200, stone: 900, iron: 60 },
    { plank: 2200, stone: 2000, iron: 800, crate: 150 },
    { plank: 4000, stone: 3500, iron: 1500, gold: 800, crystal: 300, crate: 400, tool: 150 },
    { plank: 8000, stone: 7000, iron: 3000, gold: 2500, crystal: 1200, crate: 800, tool: 500, wheel: 100 },
    { plank: 14000, stone: 10000, iron: 5000, gold: 5000, crystal: 3500, crate: 1500, tool: 1200, wheel: 400 },
    { plank: 20000, stone: 16000, iron: 9000, gold: 9000, crystal: 8000, crate: 3000, tool: 2500, wheel: 1200 },
  ] as Amounts[],
  /** Nights the village must have survived before each of those upgrades. */
  damNights: [0, 1, 2, 4, 7, 10, 13, 16],

  walkSpeed: 1.7,
  /** Walking on a path is faster. */
  pathBonus: 1.5,
  chopSeconds: 4,
  pickSeconds: 3,
  /** Digging a tile of rock: near the entrance, and extra at the very bottom. */
  digSeconds: 4,
  digSecondsDeep: 10,
  /** Extra goods from a tile that holds ore. */
  veinGoods: 3,
  /** Animals that can work at the same deposit. */
  minersPerDeposit: 3,
  /** Harder ore takes longer to cut, and asks for experienced miners: every rank they lack makes it slower still. */
  mineSeconds: { stone: 9, iron: 9, gold: 14, crystal: 22 } as Record<Ore, number>,
  oreRank: { stone: 0, iron: 1, gold: 2, crystal: 3 } as Record<Ore, number>,
  slowPerMissingRank: 0.5,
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
  workSeconds: { nursery: 6, sawmill: 2.2, holt: 15, berries: 9, walrus: 7, workshop: 6, smithy: 8, wheelwright: 12, dock: 1.5 } as Partial<Record<BuildingKind, number>>,
  machineSpeedPerLevel: 0.5,
  /** Finished items a building holds before it pauses. */
  outputBuffer: 3,
  /** Items of each kind that can wait inside a machine, or twice what it needs if that is more. */
  inputBuffer: 5,
  /** What machines use for one item. */
  needs: { sawmill: { log: 1 }, workshop: { plank: 3 }, smithy: { iron: 2, log: 2 }, wheelwright: { crate: 1, tool: 1 } } as Partial<Record<BuildingKind, Partial<Record<RawGood, number>>>>,
  /** Other goods that can queue inside a sawmill on their way through. */
  passBuffer: 3,
  /** Storage per good, per barn level. */
  barnSpace: [80, 160, 320, 640, 1000, 1500, 2200, 3000],

  /** Night raids. The player decides when night falls; nothing is ever stolen while away. */
  raid: {
    /** Foxes in the first night, and extra per night survived. */
    foxes: 2,
    foxesPerNight: 1,
    mostFoxes: 16,
    /** From these nights on they come from one, two and three sides. */
    frontsFromNight: [1, 2, 5],
    health: 5,
    /** Health grows by this factor every night, so defence has to keep growing too. */
    healthGrowth: 1.15,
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
    /** Seconds a boar or badger needs to break a building. */
    smashSeconds: 4,
    smashSecondsPerLevel: 1.5,
    /** Pieces of wall a ram breaks before it has had enough. */
    ramPieces: 4,
    loot: 6,
    /** Share of the foxes that must be chased off to win the night. */
    winShare: 0.6,
  },
  /** Thieves by daylight, so a big village always needs somebody on watch. */
  day: {
    fromDamLevel: 5,
    /** Seconds of play between visits. */
    seconds: 540,
    thieves: 2,
    /** One more for every so many nights won. */
    nightsPerThief: 4,
    most: 8,
    /** They are weaker than those of the night. */
    health: 0.7,
    reward: 0.4,
  },
  /** The year of the valley. */
  season: {
    fromDamLevel: 2,
    seconds: 900,
    farm: { spring: 1.15, summer: 1, autumn: 1.4, winter: 0.5 },
    appetite: { spring: 1, summer: 1, autumn: 1, winter: 1.4 },
  },
  market: {
    fromDamLevel: 2,
    orders: 3,
    seconds: 40,
    declineSeconds: 120,
    /** Worth of an order at dam level 1, and how it grows. */
    worth: 55,
    worthPower: 1.7,
    /** Part of that worth that traders pay. */
    pays: 0.9,
    charmEvery: 5,
    value: { log: 1, plank: 2, stone: 2, herb: 3, fish: 2, berry: 2, clam: 4, iron: 6, gold: 12, crystal: 20, crate: 8, tool: 16, wheel: 32, pie: 34, jam: 26, stew: 40 } as Record<Good, number>,
  },
  /** What the colony builds together. */
  colony: { perStage: 0.04, stages: 5, gift: 100 },
  /** Raids between friends. The server knows the same limits. */
  friendly: { most: 8, health: 6, herbsEach: 4, mostPerGood: 30, mostLoot: 100, prize: { gold: 5, herb: 10 } },
  hunger: {
    fromDamLevel: 3,
    /** Seconds from well fed to hungry. */
    seconds: 300,
    /** Part of the bar that one berry, fish or clam fills. */
    perMeal: 0.5,
    /** Speed of hungry animals. */
    slow: 0.6,
  },
  outpost: {
    /** Seconds of play between raids on an outpost. These come by themselves. */
    threatSeconds: 3600,
    /** The alarm sounds this long before they arrive. */
    warnSeconds: 300,
    /** Extra reward for calling them while the alarm is still far off. */
    earlyBonus: 0.25,
    /** Animals that can flee to the valley before the last night. */
    evacuees: 3,
    /** Warning time after a long absence. */
    graceSeconds: 180,
    /** Nights that may be lost in a row before the outpost falls. */
    hold: 3,
    found: { cave: { plank: 30, stone: 40 }, snow: { plank: 60, stone: 60, iron: 20 } } as Record<string, Amounts>,
    foundDamLevel: 2,
    start: { cave: { log: 20, plank: 15, stone: 10 }, snow: { log: 30, plank: 30, stone: 30, herb: 10 } } as Record<string, Amounts>,
    tunnelCosts: [{ stone: 40, plank: 20 }, { stone: 80, iron: 20 }, { stone: 120, iron: 40, gold: 20 }] as Amounts[],
    /** Goods per second that a tunnel carries, per level. */
    tunnelRate: [0.4, 0.9, 2],
    roadCost: { stone: 260, plank: 120, iron: 50 } as Amounts,
    roadRate: 1.5,
    /** A walled road closes one side to raiders, and help from home arrives quicker. */
    roadDefence: 0.3,
  },
  skill: {
    /** Goods gathered (or the same worth of other work) for each rank, and the speed it gives. */
    ranks: [100, 500, 2000, 5000],
    boosts: [0.1, 0.25, 0.45, 0.7],
    perBuild: 4,
    perHit: 2,
  },
  /** Gifts between members of a colony. The server checks the same amounts. */
  parcel: { most: 20, rare: { iron: 10, gold: 5, crystal: 3 }, guardCost: { plank: 15, stone: 15 }, guardNights: 3, guests: 3, remember: 100 },
  guild: { most: 6, perLevel: 0.08, levelsPerHall: 2 },
  guard: { damage: 2, damagePerTier: 1.2, seconds: 0.8, reach: 1.5, speed: 1.35, bruises: 5, bruisesPerTier: 2, dizzySeconds: 7 },
  /**
   * Every next building of a kind costs more than the one before: (1 + step * how many there are) ^ power.
   * Real players filled their barns faster than they could spend.
   */
  dearer: { step: 0.5, small: 0.25, power: 1.4, smallKinds: ['nursery', 'berries', 'dock', 'barn'] as BuildingKind[], free: ['lodge', 'barn'] as BuildingKind[] },
  /** Slow, but it reaches far and hits everybody around. */
  catapult: { damage: [7, 14, 28], range: [9, 10, 11], seconds: 4, flightSeconds: 0.9, splash: 1.8 },
  /** Speed that is left for raiders among the bees. */
  hive: { slow: [0.65, 0.55, 0.45], range: [3.5, 4.5, 5.5] },
  /** Extra damage for towers and catapults around a signal fire. */
  beacon: { boost: [0.25, 0.4], range: [7, 9] },
  tower: { damage: [2, 3.5, 6, 11, 18, 28], range: [4.5, 5.5, 6.5, 7.5, 8, 8.5], seconds: 1.2, flightSeconds: 0.35 },

  /** The otter moves in once the pond is this deep. */
  otterFromDamLevel: 2,
  recipes: {
    pie: { needs: { fish: 8, berry: 8 }, seconds: 45 },
    jam: { needs: { berry: 12 }, seconds: 30 },
    stew: { needs: { clam: 8, herb: 6 }, seconds: 60 },
  } as Record<Dish, { needs: Amounts; seconds: number }>,
  maxHearts: 5,
  /** Dishes for each next heart. A feast takes nineteen. */
  heartCosts: [1, 2, 3, 5, 8],
  /** A full row is a feast, worth this many hearts extra. */
  feastHearts: 2,
  /** Share of what a building cost that a repair takes, in logs and again in stone. Never planks: the sawmill may be broken. */
  repairShare: 0.75,
  /** Extra canal speed (tiles per second) per otter heart. */
  otterSpeedPerHeart: 0.25,
  /** Extra strength of guards and towers per walrus heart. */
  defencePerHeart: 0.05,
  /** Extra work speed of all beavers per village heart. */
  villageSpeedPerHeart: 0.08,
}
