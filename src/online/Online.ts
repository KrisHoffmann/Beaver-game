import { all, type Realm } from '../sim/realm'
import { inDanger, readParcels, type Parcel } from '../sim/parcels'
import { decodeSave, encodeSave } from '../sim/save'
import { api, reason, type Card, type Overview, type Who } from './api'

const KEY = 'beaver-game-online'
const EVERY_MS = 60_000

export interface OnlineState {
  /** Null until the player joined in online. */
  name: string | null
  email: string | null
  colony: Overview['colony']
  parcels: Parcel[]
  /** Colony code from an invitation link. */
  invite: string
  busy: boolean
  error: string
}

/** Which online save this device continues from. */
interface Bookmark {
  user: string
  revision: number
}

interface Village {
  get: () => Realm
  /** A newer village came in from another device. */
  replace: (realm: Realm) => void
}

const card = (realm: Realm): Card => ({
  dam: realm.places.valley.damLevel,
  animals: all(realm).reduce((n, p) => n + p.beavers.filter((b) => !b.guest).length, 0),
  nights: all(realm).reduce((n, p) => n + p.nights, 0),
  alarm: inDanger(realm),
})

/** Keeps the village saved online and knows the colony. The game itself never waits for it. */
export class Online {
  state: OnlineState = { name: null, email: null, colony: null, parcels: [], invite: '', busy: false, error: '' }
  private who: Who | null = null
  private syncing: Promise<void> | null = null

  constructor(private readonly village: Village) {
    const url = new URL(location.href)
    const invite = (url.searchParams.get('join') ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 12).toUpperCase()
    if (invite) {
      this.state.invite = invite
      url.searchParams.delete('join')
      history.replaceState(null, '', url)
    }
    if (this.bookmark) void this.sync()
    setInterval(() => !document.hidden && this.state.name && void this.sync(), EVERY_MS)
    document.addEventListener('visibilitychange', () => {
      if (!this.state.name && !this.bookmark) return
      if (document.hidden) void this.push().catch(() => undefined)
      else void this.sync()
    })
  }

  private get bookmark(): Bookmark | null {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Bookmark | null
    } catch {
      return null
    }
  }
  private set bookmark(value: Bookmark | null) {
    try {
      if (value) localStorage.setItem(KEY, JSON.stringify(value))
      else localStorage.removeItem(KEY)
    } catch {
      // Without storage this device simply starts from the online save every time.
    }
  }
  private get revision(): number {
    return this.bookmark?.user === this.who?.id ? (this.bookmark?.revision ?? 0) : 0
  }

  private set(change: Partial<OnlineState>): void {
    this.state = { ...this.state, ...change }
  }

  /** Something the player asked for. Shows what went wrong; true when it worked. */
  async ask(work: () => Promise<void>): Promise<boolean> {
    if (this.state.busy) return false
    this.set({ busy: true, error: '' })
    try {
      await work()
      this.set({ busy: false })
      return true
    } catch (error) {
      this.set({ busy: false, error: reason(error) })
      return false
    }
  }
  clearError(): void {
    if (this.state.error) this.set({ error: '' })
  }

  /** Quietly in the background. Without a connection the next round tries again. */
  sync(): Promise<void> {
    return (this.syncing ??= this.round().catch(() => undefined).finally(() => (this.syncing = null)))
  }
  private async round(): Promise<void> {
    await this.refresh()
    if (this.state.name) await this.push()
  }

  /** Read the colony, and take over a newer village from another device. */
  async refresh(): Promise<void> {
    this.who = await api.who()
    if (!this.who) return this.set({ name: null, email: null, colony: null, parcels: [] })
    const seen = await api.overview()
    if (seen.revision > 0 && seen.revision !== this.revision && !all(this.village.get()).some((p) => p.raid)) await this.pull()
    const { received } = this.village.get()
    const parcels = readParcels(seen.parcels)
    const done = parcels.filter((p) => received.includes(p.id)).map((p) => p.id)
    // An invitation is used up once we are in.
    const invite = seen.colony?.code === this.state.invite ? '' : this.state.invite
    this.set({ name: seen.name, email: this.who.email, colony: seen.colony, invite, parcels: parcels.filter((p) => !received.includes(p.id)) })
    if (done.length) await this.confirm(done)
  }

  private async pull(): Promise<void> {
    const found = await api.load()
    const realm = found && decodeSave(found.save, Date.now())
    if (!found || !realm || !this.who) return
    this.bookmark = { user: this.who.id, revision: found.revision }
    this.village.replace(realm)
  }

  /** Save online. When another device was first, its village wins. */
  async push(): Promise<boolean> {
    this.who ??= await api.who()
    if (!this.who) return false
    const realm = this.village.get()
    const revision = await api.save(encodeSave(realm), this.revision, card(realm))
    if (revision === null) {
      if (!all(this.village.get()).some((p) => p.raid)) await this.pull()
      return false
    }
    this.bookmark = { user: this.who.id, revision }
    return true
  }

  /** Tell the server which parcels are unpacked, but only once that is saved. */
  async confirm(ids: number[]): Promise<void> {
    if (await this.push()) await api.took(ids)
  }

  /** Join in with a name. Nobody needs an email for that. */
  async enter(name: string): Promise<void> {
    if (!(await api.who())) await api.startAsGuest()
    await api.setName(name)
    await this.refresh()
    await this.push()
  }
  async signIn(email: string, password: string): Promise<void> {
    await api.signIn(email, password)
    this.bookmark = null
    await this.refresh()
    if (this.state.name) await this.push()
  }
  async forget(): Promise<void> {
    await api.forget()
    this.bookmark = null
    this.who = null
    this.set({ name: null, email: null, colony: null, parcels: [] })
  }
}
