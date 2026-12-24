// Every tunable number lives here. All values are first guesses, not balanced yet.
export const BALANCE = {
  startWood: 10,
  /** Wood gathered per second, per dam level. */
  woodPerSecond: 0.5,
  /** Storage cap per dam level: also limits what you earn while away. */
  woodCapPerLevel: 100,
  damUpgradeBase: 25,
  damUpgradeGrowth: 1.5,
  maxDamLevel: 10,
} as const
