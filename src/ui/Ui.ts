import { BALANCE } from '../sim/balance'
import { canPay, canRaiseDam, type BaseState } from '../sim/base'
import { fits, placeCost } from '../sim/build'
import { DECOR } from '../sim/catalog'
import { hasMarket } from '../sim/market'
import { foxesKnow } from '../sim/raid'
import { hasSeasons, seasonOf } from '../sim/season'
import { all, here, type Realm } from '../sim/realm'
import { isMuted, sfx, toggleMute } from '../sfx'
import type { Mode } from '../game/mode'
import { STEPS, type Hint } from './hint'
import { develop, pic, sign } from './pics'
import { esc, price } from './bits'
import { byTouch } from './guide'
import { inBar, ledger, stockBar } from './ledger'
import { Rates } from './rates'
import type { Social } from './colony'
import { SEASON_WORDS } from './trade'
import { sheetHtml, type Sheet } from './sheets'
import { BUILDING_WORDS, DECOR_WORDS, PLACE_WORDS } from './words'
import './style.css'
import './desk.css'

const WIDE = 'beaver-game-goods'

/** Interface on top of the game canvas. It shows state and reports what the player presses. */
export class Ui {
  readonly root: HTMLElement
  private readonly shown = new Map<string, string>()
  private sheet: Sheet | null = null
  private message = ''
  private pressed: string | null = null
  private lastStock: Record<string, number> = {}
  private readonly rates = new Rates()
  /** Whether the full list of goods is open. */
  private wide = remembered()

  constructor(
    parent: HTMLElement,
    private readonly onAction: (action: string) => void,
  ) {
    this.root = document.createElement('div')
    this.root.id = 'ui'
    this.root.innerHTML = `
      <div class="labels" data-part="labels"></div>
      <header><button class="stock" data-act="stock" data-key="G" data-part="stock" aria-label="All goods"></button><div class="ledger" data-part="ledger" hidden></div><div class="say" data-part="say" role="status"></div></header>
      <aside><div class="tools"><button class="square" data-act="mute" data-part="mute"></button>
        <button class="square" data-act="open:menu" aria-label="Menu">${sign('menu')}</button></div>
        <canvas class="map" data-part="map" aria-label="Map of the valley"></canvas><div class="side" data-part="side"></div></aside>
      <footer data-part="bar"></footer>
      <div class="scrim" data-act="close"></div>
      <section class="sheet" data-part="sheet" role="dialog" aria-modal="true" aria-label="Details" inert>
        <button class="square close" data-act="close" aria-label="Close">${sign('close')}</button><div data-part="content"></div></section>`
    parent.append(this.root)

    // Compare where a press starts and ends, because the content may refresh in between.
    this.root.addEventListener('pointerdown', (e) => (this.pressed = actionOf(e.target)))
    this.root.addEventListener('pointerup', (e) => {
      const target = document.elementFromPoint(e.clientX, e.clientY)
      const action = actionOf(target)
      if (action && action === this.pressed) this.act(action, target)
      this.pressed = null
    })
    // Scrolling a sheet must not press what is under the finger.
    this.root.addEventListener('pointercancel', () => (this.pressed = null))
    // Keyboard presses arrive as clicks without a pointer.
    this.root.addEventListener('click', (e) => e.detail === 0 && this.act(actionOf(e.target), e.target))
    // The go key of a phone keyboard presses the first button after the field.
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return
      const steps = [...this.part('content').querySelectorAll('input, .btn.go')]
      const next = steps[steps.indexOf(e.target) + 1]
      if (next instanceof HTMLInputElement) return next.focus()
      e.target.blur()
      this.act(actionOf(next ?? null), next ?? null)
    })
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const button = this.root.querySelector(`[data-key="${e.code.replace('Key', '')}"]`)
      if (button && this.sheet !== 'hello') this.act(actionOf(button), button)
    })
    window.addEventListener('keydown', (e) => e.key === 'Escape' && (this.isOpen ? this.close() : this.onAction('mode:look')))
  }

  get showing(): Sheet | null {
    return this.sheet
  }
  get isOpen(): boolean {
    return this.sheet !== null
  }

  open(sheet: Sheet, message = ''): void {
    if (this.sheet !== sheet) {
      this.part('sheet').scrollTop = 0
      this.onAction('opened')
    }
    this.sheet = sheet
    this.message = message
    this.part('sheet').inert = false
    this.part('sheet').classList.toggle('hello', sheet === 'hello')
    this.root.classList.add('open')
  }

  close(): void {
    // Olive waits for an answer.
    if (this.sheet === 'fallen') this.onAction('mourn')
    else if (this.sheet !== 'hello') this.dismiss()
  }

  dismiss(): void {
    this.sheet = null
    this.part('sheet').inert = true
    this.root.classList.remove('open')
  }

  update(realm: Realm, mode: Mode, hint: Hint, social: Social): void {
    const state = here(realm)
    const known = inBar(state)
    if (!social.visiting) this.rates.watch(realm)
    this.part('stock').classList.toggle('many', known.length > 6)
    this.set('stock', stockBar(state, this.wide))
    this.part('ledger').hidden = !this.wide || Boolean(social.visiting)
    if (this.wide) this.set('ledger', ledger(state, this.rates))
    for (const good of known) {
      const now = state.stock[good]
      if (now > (this.lastStock[good] ?? now)) this.pop(this.part('stock').querySelector(`[data-good="${good}"]`))
      this.lastStock[good] = now
    }
    this.set('say', `${pic(hint.who)}<p>${hint.step ? `<small>Step ${hint.step} of ${STEPS}</small>` : ''}${hint.text}</p>`)
    this.set('mute', sign(isMuted() ? 'mute' : 'sound', isMuted() ? 'Turn sound on' : 'Turn sound off'))
    this.set('side', social.visiting ? '' : sideButtons(realm, state, social))
    this.root.classList.toggle('visiting', Boolean(social.visiting))
    this.set('bar', social.visiting ? (social.visiting.raid ? raidBar(here(realm), social.visiting.name) : guestBar(realm, social.visiting)) : bar(state, mode))

    this.light(hint.press ?? [])
    if (!this.sheet) return
    this.set('content', sheetHtml(this.sheet, realm, this.message, social))
    const progress = this.root.querySelector<HTMLElement>('[data-cooking]')
    const { cooking, secondsLeft } = state.kitchen
    if (progress && cooking) progress.style.width = `${100 - (secondsLeft / BALANCE.recipes[cooking].seconds) * 100}%`
  }

  private act(action: string | null, target: EventTarget | null): void {
    if (!action) return
    const element = target instanceof Element ? target.closest('[data-act]') : null
    if (element?.getAttribute('aria-disabled') === 'true') {
      sfx.no()
      element.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }], 180)
      return
    }
    if (action !== 'close' || this.isOpen) sfx.tap()
    if (action === 'close') this.close()
    else if (action === 'mute') toggleMute()
    else if (action === 'stock') remember((this.wide = !this.wide))
    else if (action.startsWith('open:')) this.open(action.slice(5) as Sheet)
    else this.onAction(action)
  }

  /** Update a part only when its content changed. */
  private set(name: string, text: string): void {
    const html = byTouch() ? text : text.replace(/>[^<]+/g, clicks)
    if (this.shown.get(name) === html) return
    this.shown.set(name, html)
    const typed = name === 'content' ? this.values() : {}
    const focus = document.activeElement instanceof HTMLInputElement ? document.activeElement.name : ''
    this.part(name).innerHTML = html
    // Fresh content must not wipe what somebody is typing.
    for (const input of name === 'content' ? this.inputs() : []) {
      if (typed[input.name]) input.value = typed[input.name]!
      if (input.name === focus) input.focus()
    }
    develop(this.part(name))
  }

  /** Let the buttons glow that the advice is about. */
  private light(actions: string[]): void {
    this.root.querySelectorAll('.point').forEach((e) => !actions.includes(e.getAttribute('data-act')!) && e.classList.remove('point'))
    for (const action of actions) this.root.querySelector(`[data-act="${action}"]:not(.point)`)?.classList.add('point')
  }

  private inputs(): HTMLInputElement[] {
    return [...this.part('content').querySelectorAll('input')]
  }
  /** Everything that is filled in on the open sheet. */
  values(): Record<string, string> {
    return Object.fromEntries(this.inputs().map((i) => [i.name, i.value.trim()]))
  }

  private pop(element: Element | null): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    element?.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 220, easing: 'ease-out' })
  }

  part(name: string): HTMLElement {
    return this.root.querySelector<HTMLElement>(`[data-part="${name}"]`)!
  }
}

/** Below the map: the other places, the night, and cards that wait for a choice. */
function sideButtons(realm: Realm, state: BaseState, { online }: Social): string {
  const alarm = all(realm).some((p) => p.raid && p !== state)
  const travel = realm.places.valley.damLevel > 1 ? `<button class="night world ${alarm ? 'on' : ''}" data-act="open:world" data-key="O">${sign('world')} ${alarm ? 'Raid!' : 'World'}</button>` : ''
  const cards = state.shared.offer ? `<button class="night cards" data-act="open:charms">${sign('card')} Charm</button>` : ''
  const friends = `<button class="night friends ${online.parcels.length || online.raids.length ? 'news' : ''}" data-act="${online.raids.length ? 'open:raids' : 'open:colony'}" data-key="L">${sign('friends')} ${online.raids.length ? 'Raided!' : online.parcels.length ? 'Parcel!' : 'Colony'}</button>`
  const { orders } = state.market
  const trade = hasMarket(state) ? `<button class="night trade ${orders.some((o) => canPay(state, o.wants)) ? 'news' : ''}" data-act="open:market" data-key="T">${sign('sail')} Trade${orders.length ? ` ${orders.length}` : ''}</button>` : ''
  const now = seasonOf(state)
  const year = hasSeasons(state) ? `<button class="night season ${now}" data-act="open:season">${sign(now)} ${SEASON_WORDS[now].name}</button>` : ''
  if (!foxesKnow(state)) return year + trade + travel + friends + cards
  const night = state.raid
    ? `<div class="night on" role="status">${pic(PLACE_WORDS[state.place].raider)} ${state.raid.foxes.length + state.raid.waiting} left</div>`
    : `<button class="night" data-act="open:night" data-key="N">${sign('moon')} Night ${state.nights + 1}</button>`
  const walls = state.rubble.length ? `<button class="night walls" data-act="rebuild">${pic('wall')} Walls ${state.rubble.length}</button>` : ''
  return year + night + walls + trade + travel + friends + cards
}

function remembered(): boolean {
  try {
    return localStorage.getItem(WIDE) === '1'
  } catch {
    return false
  }
}
function remember(wide: boolean): void {
  try {
    localStorage.setItem(WIDE, wide ? '1' : '0')
  } catch {
    // Then it simply starts closed next time.
  }
}

/** While raiding a friend: how it goes. */
function raidBar({ raid }: BaseState, name: string): string {
  const taken = raid ? Object.values(raid.stolen).reduce((a, b) => a + b, 0) : 0
  const text = raid ? `${raid.total - raid.chased} of ${raid.total} still going, ${taken} goods taken` : 'The raid is over.'
  return `<div class="placing guest"><div><b>Raid on ${esc(name)}</b><p>${text}</p>${raid ? '' : '<div class="row"><button class="btn go" data-act="net:home">Go home</button></div>'}</div></div>`
}

/** While visiting: where to look, and the way home. */
function guestBar(realm: Realm, { id, name }: { id: string; name: string }): string {
  const places = all(realm)
  const tabs = places.length > 1 ? `<div class="row">${places.map((p) => `<button class="btn ${p.place === realm.at ? 'go' : 'plain'}" data-act="go:${p.place}">${PLACE_WORDS[p.place].name}</button>`).join('')}</div>` : ''
  return `<div class="placing guest"><div><b>${esc(name)}’s village</b>${tabs}<div class="row"><button class="btn plain" data-act="open:send:${id}">Send something</button><button class="btn go" data-act="net:home">Go home</button></div></div></div>`
}

/** The bottom bar: tools, or the choices for what is being placed. */
function bar(state: BaseState, mode: Mode): string {
  if (mode.kind === 'place') {
    const moving = state.buildings.find((b) => b.id === mode.moving)
    const allowed = fits(state, mode.building, mode.at, moving)
    return `<div class="placing"><button class="btn danger icon" data-act="mode:look" aria-label="Cancel">${sign('close')}</button>
      <div><b>${BUILDING_WORDS[mode.building].name}</b><div class="chips">${moving ? '<span class="free">Moving is free</span>' : price(state, placeCost(state, mode.building))}</div></div>
      <button class="btn plain icon" data-act="spin" data-key="R" aria-label="Turn">${sign('turn')}</button>
      <button class="btn go" data-act="confirm" ${allowed ? '' : 'aria-disabled="true"'}>${sign('check')} ${moving ? 'Put here' : 'Build here'}</button></div>`
  }
  if (mode.kind === 'decor') {
    return `<div class="placing">${pic(mode.decor, 'big')}<div><b>${DECOR_WORDS[mode.decor].name}</b><div class="chips">${price(state, DECOR[mode.decor])}</div></div><button class="btn go" data-act="mode:look">Done</button></div>`
  }
  const tool = (key: string, action: string, picture: string, label: string, on = false, extra = '') =>
    `<button class="tool ${extra}" data-act="${action}" data-key="${key}" ${action.startsWith('mode') ? `aria-pressed="${on}"` : ''}>${pic(picture)}<span>${label}</span><kbd>${key}</kbd></button>`
  const toggle = (kind: 'dig' | 'clear' | 'mine', label: string) => tool({ dig: 'C', clear: 'X', mine: 'M' }[kind], `mode:${mode.kind === kind ? 'look' : kind}`, kind === 'mine' ? 'beaver-miner-1-1' : kind, mode.kind === kind ? 'Done' : label, mode.kind === kind)
  return `<nav>${state.rock.length ? toggle('mine', 'Mine') : ''}${tool('B', 'open:build', 'build', 'Build')}${toggle('dig', 'Canal')}${toggle('clear', 'Clear')}
    ${tool('H', 'open:dam', 'dam', 'Dam', false, canRaiseDam(state) ? 'ready' : '')}${tool('V', 'open:village', 'beaver-helper-1-1', 'Village')}</nav>`
}

/** With a mouse you click. Only for text, never inside a tag. */
const clicks = (text: string): string => text.replace(/\bTap\b/g, 'Click').replace(/\btap\b/g, 'click')

const actionOf = (target: EventTarget | null): string | null =>
  target instanceof Element ? (target.closest('[data-act]')?.getAttribute('data-act') ?? null) : null
