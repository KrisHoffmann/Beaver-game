/** Small seeded generator (mulberry32): same seed, same numbers. Advances the seed it is given. */
export function random(draft: { seed: number }): number {
  draft.seed = (draft.seed + 0x6d2b79f5) | 0
  let t = draft.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
