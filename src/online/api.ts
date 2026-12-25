import type { SupabaseClient } from '@supabase/supabase-js'
import type { Amounts } from '../sim/goods'
import type { Volunteer } from '../sim/parcels'
import { ONLINE_KEY, ONLINE_URL } from './config'

export interface Member {
  id: string
  name: string
  me: boolean
  /** Empty until their village was saved online for the first time. */
  dam: number | null
  animals: number | null
  nights: number | null
  alarm: 'cave' | 'snow' | null
  seen: number | null
}
export interface Overview {
  name: string | null
  revision: number
  colony: { name: string; code: string; members: Member[] } | null
  parcels: unknown
}
export interface Card {
  dam: number
  animals: number
  nights: number
  alarm: string | null
}

let client: Promise<SupabaseClient> | null = null
/** Loaded when it is first needed, so playing alone stays quick and works offline. */
const open = (): Promise<SupabaseClient> =>
  (client ??= import('@supabase/supabase-js').then((m) => m.createClient(ONLINE_URL, ONLINE_KEY), (e: unknown) => { client = null; throw e }))

async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await (await open()).rpc(name, args)
  if (error) throw error
  return data as T
}

export interface Who {
  id: string
  email: string | null
}

export const api = {
  /** Who is signed in on this device, if anybody. */
  async who(): Promise<Who | null> {
    const { data } = await (await open()).auth.getSession()
    const user = data.session?.user
    return user ? { id: user.id, email: user.email || null } : null
  },
  async startAsGuest(): Promise<void> {
    const { error } = await (await open()).auth.signInAnonymously()
    if (error) throw error
  },
  /** An email and password, so the village can be opened on another phone. */
  async protect(email: string, password: string): Promise<void> {
    const { error } = await (await open()).auth.updateUser({ email, password })
    if (error) throw error
  },
  async signIn(email: string, password: string): Promise<void> {
    const { auth } = await open()
    const old = (await auth.getSession()).data.session
    const { error } = await auth.signInWithPassword({ email, password })
    if (error) throw error
    // The guest that played on this device until now would stay behind in its colony forever.
    if (old?.user.is_anonymous) {
      await fetch(`${ONLINE_URL}/rest/v1/rpc/delete_me`, { method: 'POST', headers: { apikey: ONLINE_KEY, authorization: `Bearer ${old.access_token}`, 'content-type': 'application/json' }, body: '{}' }).catch(() => undefined)
    }
  },
  async forget(): Promise<void> {
    await call('delete_me')
    await (await open()).auth.signOut({ scope: 'local' })
  },
  overview: () => call<Overview>('overview'),
  setName: (name: string) => call<void>('set_name', { p_name: name }),
  load: () => call<{ save: string; revision: number } | null>('load_village'),
  save: (save: string, revision: number, { dam, animals, nights, alarm }: Card) =>
    call<number | null>('save_village', { p_save: save, p_revision: revision, p_dam: dam, p_animals: animals, p_nights: nights, p_alarm: alarm }),
  found: (name: string) => call<void>('found_colony', { p_name: name }),
  join: (code: string) => call<void>('join_colony', { p_code: code }),
  leave: () => call<void>('leave_colony'),
  visit: (id: string) => call<string | null>('visit', { p_player: id }),
  sendGoods: (to: string, good: string, amount: number) => call<void>('send_parcel', { p_to: to, p_good: good, p_amount: amount, p_guard: null }),
  sendGuard: (to: string, guard: Volunteer) => call<void>('send_parcel', { p_to: to, p_good: null, p_amount: 0, p_guard: guard }),
  more: () => call<unknown>('colony_more'),
  give: (good: string, amount: number) => call<number>('give_project', { p_good: good, p_amount: amount }),
  openRaids: (open: boolean) => call<void>('open_raids', { p_open: open }),
  startRaid: (to: string) => call<{ id: number; save: string }>('start_raid', { p_to: to }),
  finishRaid: (id: number, stars: number, loot: Amounts) => call<void>('finish_raid', { p_raid: id, p_stars: stars, p_loot: loot }),
  sawRaids: (ids: number[]) => call<void>('saw_raids', { p_ids: ids }),
  took: (ids: number[]) => call<void>('took_parcels', { p_ids: ids }),
}

const REASONS: Record<string, string> = {
  no_colony: 'No colony has that code. Check it and try again.',
  colony_full: 'That colony is full.',
  not_in_colony: 'You are not in the same colony any more.',
  raid_here: 'You are under attack! Finish the raid first.',
  raids_closed: 'Raids only work when you both switched them on.',
  raided_enough: 'They had enough raids for now. Try again later.',
  no_village: 'Their village is not online yet.',
  enough_today: 'That is enough for today. You can send more tomorrow.',
  invalid_credentials: 'That email and password do not belong together.',
  email_exists: 'That email already has a village. Use “I already have a village”.',
  user_already_exists: 'That email already has a village. Use “I already have a village”.',
  weak_password: 'Choose a password of at least 8 characters.',
  same_password: 'That is already your password.',
  email_address_invalid: 'That email address does not look right.',
  validation_failed: 'That email address does not look right.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes.',
  23514: 'Use 2 to 16 letters or numbers for a name.',
}
/** What went wrong, in words for the player. */
export function reason(error: unknown): string {
  const { code = '', message = '' } = (error ?? {}) as { code?: string; message?: string }
  return REASONS[message] ?? REASONS[code] ?? 'That did not work. Check your connection and try again.'
}
