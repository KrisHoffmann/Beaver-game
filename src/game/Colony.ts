import { api } from '../online/api'
import { Online } from '../online/Online'
import { sfx } from '../sfx'
import { BALANCE } from '../sim/balance'
import { canPay, pay } from '../sim/base'
import type { Amounts, Good } from '../sim/goods'
import { packGoods, parcelMost, receive, unpackGoods, volunteer } from '../sim/parcels'
import { advanceRealm, all, put, type Realm } from '../sim/realm'
import { decodeSave } from '../sim/save'
import type { Social } from '../ui/colony'
import type { Ui } from '../ui/Ui'

interface Home {
  get: () => Realm
  change: (realm: Realm) => boolean
  replace: (realm: Realm) => void
  /** Start or end a visit. */
  show: () => void
}

/** What the player does with friends: joining, visiting and sending parcels. */
export class Colony {
  readonly online: Online
  visit: { id: string; name: string; realm: Realm } | null = null
  private note = ''

  constructor(private readonly home: Home, private readonly ui: Ui) {
    this.online = new Online({ get: home.get, replace: home.replace })
    if (this.online.state.invite) ui.open('colony')
  }

  get social(): Social {
    return { online: this.online.state, home: this.home.get(), visiting: this.visit, note: this.note }
  }

  /** Forget old messages when another sheet opens. */
  opened(): void {
    this.note = ''
    this.online.clearError()
  }

  async act(what: string, id: string, extra: string, values: Record<string, string>): Promise<void> {
    const { online } = this
    const { name = '', code = '', colony = '', email = '', password = '' } = values
    const ask = async (work: () => Promise<void>, then?: () => void) => {
      this.note = ''
      if (!(await online.ask(work))) return sfx.no()
      sfx.good()
      then?.()
    }
    const again = () => this.ui.open('colony')
    switch (what) {
      case 'enter': return ask(async () => {
        await online.enter(name)
        if (!online.state.invite || online.state.colony) return
        await api.join(online.state.invite)
        await online.refresh()
      })
      case 'join': return ask(async () => { await api.join(code); await online.refresh() })
      case 'found': return ask(async () => { await api.found(colony); await online.refresh() })
      case 'leave': return ask(async () => { await api.leave(); await online.refresh() }, again)
      case 'protect': return ask(async () => { await api.protect(email, password); await online.refresh() })
      case 'login': return ask(() => online.signIn(email, password), again)
      case 'forget': return ask(() => online.forget(), again)
      case 'share': return this.share()
      case 'visit': return ask(() => this.go(id), () => this.ui.dismiss())
      case 'home': return this.goHome()
      case 'goods': return this.sendGoods(id, extra as Good, ask)
      case 'guard': return this.sendGuard(id, ask)
      case 'unpack': return this.unpack()
    }
  }

  private async share(): Promise<void> {
    const { colony } = this.online.state
    if (!colony) return
    const url = `${location.origin}${location.pathname}?join=${colony.code}`
    try {
      if (navigator.share) await navigator.share({ title: 'Beaver Game', text: `Join my beaver colony ${colony.name}!`, url })
      else {
        await navigator.clipboard.writeText(url)
        this.note = 'The invitation link is copied. Paste it in a message.'
      }
    } catch (error) {
      // Closing the share menu is not a problem.
      if ((error as Error).name !== 'AbortError') this.note = `Send them this link: ${url}`
    }
  }

  private async go(id: string): Promise<void> {
    const member = this.online.state.colony?.members.find((m) => m.id === id)
    // Nobody leaves home in the middle of a raid.
    if (!member) throw new Error('not_in_colony')
    if (all(this.home.get()).some((p) => p.raid)) throw new Error('raid_here')
    const text = await api.visit(id)
    const now = Date.now()
    const found = text ? decodeSave(text, now) : null
    if (!found) throw new Error('no_village')
    // Guests see daily life. Raids there are up to the owner.
    let realm: Realm = { ...advanceRealm(found, now), at: 'valley' }
    for (const place of all(realm)) realm = put(realm, { ...place, threat: null, raid: null, report: null })
    this.visit = { id, name: member.name, realm }
    this.home.show()
  }
  private goHome(): void {
    this.visit = null
    this.ui.dismiss()
    this.home.show()
  }

  private async send(goods: Amounts, packed: Realm, work: () => Promise<void>, ask: (w: () => Promise<void>, then?: () => void) => Promise<void>, thanks: string): Promise<void> {
    if (this.online.state.busy || !this.home.change(packed)) return sfx.no()
    await ask(async () => {
      try {
        await work()
      } catch (error) {
        this.home.change(unpackGoods(this.home.get(), goods))
        throw error
      }
    }, () => (this.note = thanks))
    void this.online.push().catch(() => undefined)
  }
  private sendGoods(id: string, good: Good, ask: (w: () => Promise<void>, then?: () => void) => Promise<void>): Promise<void> {
    const realm = this.home.get()
    const amount = Math.min(parcelMost(good), realm.places.valley.stock[good])
    return this.send({ [good]: amount }, packGoods(realm, good, amount), () => api.sendGoods(id, good, amount), ask, 'Your parcel is on its way.')
  }
  private async sendGuard(id: string, ask: (w: () => Promise<void>, then?: () => void) => Promise<void>): Promise<void> {
    const realm = this.home.get()
    const guard = volunteer(realm)
    const cost = BALANCE.parcel.guardCost
    if (!guard || !canPay(realm.places.valley, cost)) return sfx.no()
    return this.send(cost, put(realm, pay(realm.places.valley, cost)), () => api.sendGuard(id, guard), ask, `${guard.name}’s volunteer is on the way.`)
  }

  private unpack(): void {
    const waiting = this.online.state.parcels
    const next = receive(this.home.get(), waiting)
    if (!this.home.change(next)) return sfx.no()
    const done = waiting.filter((p) => next.received.includes(p.id)).map((p) => p.id)
    this.online.state = { ...this.online.state, parcels: waiting.filter((p) => !done.includes(p.id)) }
    sfx.great()
    void this.online.confirm(done).catch(() => undefined)
  }
}
