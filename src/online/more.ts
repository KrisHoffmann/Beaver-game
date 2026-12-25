import { BALANCE } from '../sim/balance'
import type { Visitors } from '../sim/friendly'
import { GOODS, type Amounts } from '../sim/goods'
import { plainName } from '../sim/parcels'

/** What the colony builds together. `needs` is null when it is finished. */
export interface Project {
  stage: number
  needs: Amounts | null
  given: Amounts
  gifts: { name: string; total: number }[]
}
export interface Rival {
  id: string
  /** Wants to raid and be raided. */
  open: boolean
  stars: number
  /** We may raid them now. */
  ready: boolean
}
export interface More {
  open: boolean
  project: Project | null
  members: Rival[]
  raids: Visitors[]
}

type Fields = Record<string, unknown>
const isRecord = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v)
const list = (v: unknown): Fields[] => (Array.isArray(v) ? v.filter(isRecord) : [])
const whole = (v: unknown, most: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(Math.min(most, Math.max(0, v))) : 0)
const goods = (v: unknown): Amounts => (isRecord(v) ? Object.fromEntries(GOODS.flatMap((g) => (whole(v[g], 99_999) ? [[g, whole(v[g], 99_999)]] : []))) : {})

/** Read what the server says. Parts of it were made by other players. */
export function readMore(value: unknown): More | null {
  if (!isRecord(value)) return null
  const p = value.project
  return {
    open: value.open === true,
    project: isRecord(p) ? {
      stage: whole(p.stage, BALANCE.colony.stages), needs: isRecord(p.needs) ? goods(p.needs) : null, given: goods(p.given),
      gifts: list(p.gifts).map((g) => ({ name: plainName(g.name), total: whole(g.total, 1e9) })),
    } : null,
    members: list(value.members).map((m) => ({ id: String(m.id), open: m.open === true, stars: whole(m.stars, 1e6), ready: m.ready === true })),
    raids: list(value.raids).map((r) => ({ id: whole(r.id, 1e12), from: plainName(r.from) || 'A friend', stars: whole(r.stars, 3), loot: goods(r.loot) })),
  }
}
