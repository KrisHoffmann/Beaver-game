import { GOODS, type Good } from '../sim/goods'
import type { PlaceId } from '../sim/lands'
import { all, type Realm } from '../sim/realm'

const SPAN = 60_000
const SLICE = 3_000
/** Bigger jumps are a purchase, a parcel or a reward, not production. */
const MOST_IN = 20
const MOST_OUT = 4

interface Slice {
  at: number
  made: Partial<Record<Good, number>>
  used: Partial<Record<Good, number>>
}
interface Track {
  updatedAt: number
  stock: Record<Good, number>
  slices: Slice[]
}
export interface Rate {
  made: number
  used: number
}

/** Measures what really comes in and goes out, over the last minute. */
export class Rates {
  private readonly tracks = new Map<PlaceId, Track>()

  watch(realm: Realm): void {
    for (const { place, stock, updatedAt } of all(realm)) {
      const track = this.tracks.get(place)
      // After an absence or a new game the old numbers mean nothing.
      if (!track || updatedAt < track.updatedAt || updatedAt - track.updatedAt > 5000) {
        this.tracks.set(place, { updatedAt, stock, slices: [{ at: updatedAt, made: {}, used: {} }] })
        continue
      }
      if (updatedAt === track.updatedAt) continue
      let slice = track.slices[track.slices.length - 1]!
      if (updatedAt - slice.at >= SLICE) track.slices.push((slice = { at: updatedAt, made: {}, used: {} }))
      while (updatedAt - track.slices[0]!.at > SPAN) track.slices.shift()
      for (const good of GOODS) {
        const change = stock[good] - track.stock[good]
        if (change > 0 && change <= MOST_IN) slice.made[good] = (slice.made[good] ?? 0) + change
        if (change < 0 && change >= -MOST_OUT) slice.used[good] = (slice.used[good] ?? 0) - change
      }
      track.stock = stock
      track.updatedAt = updatedAt
    }
  }

  /** Per minute, or null while there is too little to go by. */
  of(place: PlaceId, good: Good): Rate | null {
    const track = this.tracks.get(place)
    if (!track) return null
    const time = track.updatedAt - track.slices[0]!.at
    if (time < 12_000) return null
    const total = (kind: 'made' | 'used') => Math.round((track.slices.reduce((sum, s) => sum + (s[kind][good] ?? 0), 0) * 60_000) / time)
    return { made: total('made'), used: total('used') }
  }
}
