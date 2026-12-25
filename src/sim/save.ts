import { BALANCE } from './balance'
import { isFree, makeBuilding, newBase, type BaseState, type Building, type Canal, type Kitchen } from './base'
import { JOBS, growFamily, newBeaver, type Beaver } from './beaver'
import { CHARMS } from './charms'
import { BUILDINGS, BUILDING_KINDS, DECOR_KINDS, FAMILY, HOMES, type BuildingKind } from './catalog'
import { DISHES, FRIENDS, GOODS, RAW_GOODS, type Amounts, type RawGood } from './goods'
import type { Market } from './market'
import { COLS, DAM_LEFT, DAM_RIGHT, DAM_ROW, FIRST_BUILD_ROW, ROWS, isLand, tileAt, type Dir } from './map'
import { LANDS, PLACES, type PlaceId } from './lands'
import { plainName } from './parcels'
import { goTo, newRealm, type Realm } from './realm'
import { TRADES, newShared, type Shared } from './village'

const SPECIES = Object.values(HOMES)
/** Raise this when the format changes, and convert older versions in `decodeSave`. */
export const SAVE_VERSION = 4
export const MAX_STOCK = 99_999

export function encodeSave(realm: Realm): string {
  return JSON.stringify({ version: SAVE_VERSION, realm })
}

/** Rebuilds all places from saved text. Returns null when it is not a usable save. */
export function decodeSave(text: string, now: number): Realm | null {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(file)) return null
  if (file.version === SAVE_VERSION) return isRecord(file.realm) ? readRealm(file.realm, now) : null
  if (!isRecord(file.state)) return null
  // Before version 4 there was only the valley.
  const valley = file.version === 1 || file.version === 2 ? fromSmallMap(file.state, now) : file.version === 3 ? read(file.state, now, 'valley', newShared()) : null
  return valley && { ...newRealm(now), places: { valley: file.version === 3 ? withHerbs(valley) : valley } }
}

function readRealm(saved: Record<string, unknown>, now: number): Realm | null {
  const places = isRecord(saved.places) ? saved.places : {}
  if (!isRecord(places.valley)) return null
  const common = shared(places.valley.shared)
  const valley = read(places.valley, now, 'valley', common)
  if (!valley) return null
  const realm: Realm = {
    ...newRealm(now), places: { valley }, received: list(saved.received).filter((id) => typeof id === 'number').slice(-BALANCE.parcel.remember),
    carriedAt: number(saved.carriedAt, 0, now, now),
  }
  for (const place of PLACES) {
    const outpost = place !== 'valley' && isRecord(places[place]) ? read(places[place], now, place, common) : null
    if (outpost) realm.places[place] = { ...outpost, hearts: valley.hearts }
  }
  return goTo(realm, PLACES.find((p) => p === saved.at) ?? 'valley')
}

function shared(value: unknown): Shared {
  const from = isRecord(value) ? value : {}
  const ids = (v: unknown) => list(v).filter((id): id is string => typeof id === 'string' && Object.hasOwn(CHARMS, id))
  const offer = ids(from.offer).slice(0, 3)
  return {
    turn: whole(from.turn, 0, 1e9, 0),
    guilds: amounts(TRADES, from.guilds, BALANCE.guild.most),
    offer: offer.length ? offer : null,
    colony: whole(from.colony, 0, BALANCE.colony.stages, 0),
    charms: list(from.charms).filter(isRecord).flatMap((c) => ids([c.id]).map((id) => ({ id, left: c.left === null ? null : whole(c.left, 1, 99, 1) }))),
  }
}

/** Herbs did not exist in older saves: let them grow where there is room. */
const withHerbs = (state: BaseState): BaseState =>
  ({ ...state, trees: [...state.trees, ...LANDS.valley.plants.filter((p) => p.kind === 'herb' && isFree(state, p)).map((p) => ({ ...p, regrow: 0 }))] })

/** Versions 1 and 2 had a small fixed map. The goods and friendships move along; the village starts fresh. */
function fromSmallMap(old: Record<string, unknown>, now: number): BaseState {
  const fresh = newBase(now)
  const stock = amounts(GOODS, old.stock ?? { log: old.logs, plank: old.planks }, MAX_STOCK)
  for (const good of GOODS) stock[good] = Math.max(stock[good], fresh.stock[good])
  const hearts = isRecord(old.hearts) ? { otter: old.hearts.otter, village: old.hearts.beaver } : {}
  return {
    ...fresh,
    stock,
    damLevel: whole(old.damLevel, 1, BALANCE.damCosts.length + 1, 1),
    hearts: amounts(FRIENDS, hearts, BALANCE.maxHearts),
    otterMet: old.otterMet === true,
  }
}

function read(saved: Record<string, unknown>, now: number, place: PlaceId, common: Shared): BaseState | null {
  const fresh = newBase(now)
  const buildings = list(saved.buildings).map(building).filter((b) => b !== null)
  if (list(saved.canals).length !== COLS * ROWS || !buildings.some((b) => b.kind === 'barn')) return null
  const land = LANDS[place]
  const link = isRecord(saved.link) ? saved.link : null
  const flow = isRecord(saved.flow) ? saved.flow : {}
  const outpost = place !== 'valley'
  const state: BaseState = {
    place,
    shared: common,
    rock: land.rock.map((r, i) => (r ? whole(list(saved.rock)[i], 0, 2, 1) : 0)),
    link: outpost && link ? { kind: link.kind === 'road' ? 'road' : 'tunnel', level: whole(link.level, 1, BALANCE.outpost.tunnelCosts.length, 1) } : null,
    flow: outpost ? Object.fromEntries(GOODS.flatMap((g) => (flow[g] === 'home' || flow[g] === 'out' ? [[g, flow[g]]] : []))) : {},
    threat: outpost ? number(saved.threat, 1, BALANCE.outpost.threatSeconds, BALANCE.outpost.graceSeconds) : null,
    hold: outpost ? whole(saved.hold, 1, BALANCE.outpost.hold, BALANCE.outpost.hold) : BALANCE.outpost.hold,
    away: outpost ? list(saved.away).map((id) => whole(id, 0, 1e9, 0)).filter((id) => buildings.some((b) => b.id === id)).slice(0, BALANCE.outpost.evacuees) : [],
    damLevel: whole(saved.damLevel, 1, BALANCE.damCosts.length + 1, 1),
    stock: amounts(GOODS, saved.stock, MAX_STOCK),
    hearts: amounts(FRIENDS, saved.hearts, BALANCE.maxHearts),
    otterMet: saved.otterMet === true,
    kitchen: kitchen(saved.kitchen),
    buildings,
    beavers: list(saved.beavers).map(beaver).filter((b) => b !== null && buildings.some((h) => h.id === b.home)) as Beaver[],
    trees: list(saved.trees).filter(isRecord)
      .flatMap((t) => {
        const plant = land.plants.find((p) => p.x === t.x && p.y === t.y)
        return plant ? [{ ...plant, regrow: number(t.regrow, 0, 600, 0) }] : []
      }),
    canals: list(saved.canals).map((c, i) => (isLand(tileAt(i)) ? canal(c) : null)),
    decor: fresh.decor.map((_, i) => DECOR_KINDS.find((k) => k === list(saved.decor)[i]) ?? null),
    leaks: list(saved.leaks).filter(isRecord).slice(0, BALANCE.maxLeaks)
      .map((l) => ({ x: whole(l.x, DAM_LEFT, DAM_RIGHT, DAM_LEFT), repaired: number(l.repaired, 0, 60, 0) })),
    nextLeakIn: number(saved.nextLeakIn, 0, 600, fresh.nextLeakIn),
    // A raid is not saved: closing the game sends the foxes home.
    nights: whole(saved.nights, 0, 9999, 0),
    raid: null,
    calendar: number(saved.calendar, 0, BALANCE.season.seconds * 4, 0),
    market: market(saved.market),
    prowl: number(saved.prowl, 0, BALANCE.day.seconds, BALANCE.day.seconds),
    rubble: list(saved.rubble).flatMap((r) => {
      const kind = isRecord(r) && DECOR_KINDS.find((k) => k === r.kind)
      return kind && isRecord(r) ? [{ at: whole(r.at, 0, COLS * ROWS - 1, 0), kind }] : []
    }).slice(0, 200),
    report: null,
    nextId: whole(saved.nextId, 1, 1e9, 1),
    seed: number(saved.seed, -(2 ** 31), 2 ** 32, 1),
    // A save from "the future" (clock was changed) must not freeze the game.
    updatedAt: number(saved.updatedAt, 0, now, now),
  }
  // Ids must stay unique, and every lodge must have its family, whatever the save says.
  state.nextId = Math.max(state.nextId, ...[...state.buildings, ...state.beavers, ...state.market.orders].map((o) => o.id + 1))
  for (const lodge of state.buildings) if (HOMES[lodge.kind] && lodge.level > 0) growFamily(state, lodge)
  return state
}

function building(value: unknown): Building | null {
  if (!isRecord(value)) return null
  const kind = BUILDING_KINDS.find((k) => k === value.kind) as BuildingKind | undefined
  if (!kind) return null
  const { size, costs } = BUILDINGS[kind]
  const at = { x: whole(value.x, 0, COLS - size, 0), y: whole(value.y, FIRST_BUILD_ROW, ROWS - size, FIRST_BUILD_ROW) }
  const level = whole(value.level, 0, costs.length, 0)
  const site: Building['site'] = isRecord(value.site)
    ? { trips: whole(value.site.trips, 1, 20, 3), done: whole(value.site.done, 0, 19, 0), ...(value.site.repair === true ? { repair: true, ...(value.site.owed === true ? { owed: true } : {}) } : {}) }
    : level === 0 ? { trips: 1, done: 0 } : null
  return {
    ...makeBuilding(whole(value.id, 1, 1e9, 1), kind, at, level),
    site: level < costs.length || site?.repair ? site : null,
    facing: isDir(value.facing) ? value.facing : 0,
    // Older saves only knew logs, in a sawmill.
    holds: isRecord(value.holds) ? Object.fromEntries(RAW_GOODS.map((g) => [g, whole((value.holds as Record<string, unknown>)[g], 0, 50, 0)] as const).filter(([, n]) => n > 0)) : kind === 'sawmill' ? { log: whole(value.input, 0, BALANCE.inputBuffer, 0) } : {},
    ships: kind === 'dock' && isRaw(value.ships) ? value.ships : null,
    output: whole(value.output, 0, BALANCE.outputBuffer, 0),
    passing: list(value.passing).filter(isRaw).slice(0, BALANCE.passBuffer),
    work: number(value.work, 0, 60, 0),
    nextExit: whole(value.nextExit, 0, 7, 0),
  }
}

/** Beavers keep who they are and what they carry; they simply pick a new task. */
function beaver(value: unknown): Beaver | null {
  if (!isRecord(value)) return null
  const at = { x: number(value.x, 0, COLS - 1, 20), y: number(value.y, DAM_ROW + 1, ROWS - 1, 13) }
  const resident = FAMILY[0]![0]!
  const carry = isRecord(value.carry) ? value.carry : null
  const good = GOODS.find((g) => g === carry?.good)
  const count = whole(carry?.count, 0, 20, 0)
  const base = newBeaver(whole(value.id, 1, 1e9, 1), whole(value.home, 1, 1e9, 1), at, resident)
  return {
    ...base,
    name: typeof value.name === 'string' ? value.name.replace(/[^\p{L} '-]/gu, '').slice(0, 16) || base.name : base.name,
    species: SPECIES.find((k) => k === value.species) ?? 'beaver',
    practice: Object.fromEntries(TRADES.flatMap((t) => { const n = whole(isRecord(value.practice) ? value.practice[t] : 0, 0, 1e9, 0); return n ? [[t, n]] : [] })),
    ...company(value),
    food: number(value.food, 0, 1, 1),
    grown: value.grown !== false,
    job: JOBS.find((j) => j === value.job) ?? 'helper',
    carry: good && count > 0 ? { good, count } : null,
  }
}

/** Guests and refugees remember where they came from. */
function company(value: Record<string, unknown>): Partial<Beaver> {
  const { guest, from } = value
  const place = isRecord(from) ? PLACES.find((p) => p === from.place) : undefined
  return {
    tier: whole(value.tier, 1, 3, 1) as 1 | 2 | 3,
    ...(isRecord(guest) ? { guest: { from: plainName(guest.from) || 'A friend', nights: whole(guest.nights, 1, BALANCE.parcel.guardNights, 1) } } : {}),
    ...(place && isRecord(from) ? { from: { place, home: whole(from.home, 1, 1e9, 1) } } : {}),
  }
}

function market(value: unknown): Market {
  const from = isRecord(value) ? value : {}
  const some = (v: unknown): Amounts => Object.fromEntries(Object.entries(amounts(GOODS, v, 9999)).filter(([, n]) => n > 0))
  return {
    done: whole(from.done, 0, 1e6, 0),
    wait: number(from.wait, 0, BALANCE.market.declineSeconds, 5),
    orders: list(from.orders).filter(isRecord).slice(0, BALANCE.market.orders)
      .map((o) => ({ id: whole(o.id, 1, 1e9, 1), wants: some(o.wants), gives: some(o.gives) })).filter((o) => Object.keys(o.wants).length > 0),
  }
}

function kitchen(value: unknown): Kitchen {
  const from = isRecord(value) ? value : {}
  const dish = (v: unknown) => DISHES.find((d) => d === v) ?? null
  const cooking = dish(from.cooking)
  return {
    cooking,
    secondsLeft: cooking ? number(from.secondsLeft, 0, BALANCE.recipes[cooking].seconds, 0) : 0,
    ready: dish(from.ready),
    again: dish(from.again),
  }
}

function canal(value: unknown): Canal | null {
  if (!isRecord(value) || !isDir(value.dir)) return null
  const item = isRecord(value.item) ? value.item : {}
  return {
    dir: value.dir,
    inlets: list(value.inlets).filter(isDir),
    fork: isRecord(value.fork) && isDir(value.fork.dir) ? { dir: value.fork.dir, only: isRaw(value.fork.only) ? value.fork.only : null, next: value.fork.next === true } : null,
    item: isRaw(item.kind) && isDir(item.from) ? { kind: item.kind, from: item.from, progress: number(item.progress, 0, 1, 0) } : null,
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const isRaw = (v: unknown): v is RawGood => (RAW_GOODS as readonly unknown[]).includes(v)
const isDir = (v: unknown): v is Dir => v === 0 || v === 1 || v === 2 || v === 3

function number(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}
const whole = (v: unknown, min: number, max: number, fallback: number): number =>
  Math.floor(number(v, min, max, fallback))

function amounts<K extends string>(keys: readonly K[], value: unknown, max: number): Record<K, number> {
  const from = isRecord(value) ? value : {}
  return Object.fromEntries(keys.map((k) => [k, whole(from[k], 0, max, 0)])) as Record<K, number>
}
