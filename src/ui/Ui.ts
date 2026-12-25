import { BALANCE } from '../sim/balance'
import { canPay, damCost, type BaseState } from '../sim/base'
import { RAW_GOODS } from '../sim/goods'
import { isMuted, sfx, toggleMute } from '../sfx'
import type { Hint } from './hint'
import { NAMES, pic, price, sheetHtml, type Sheet } from './sheets'
import './style.css'

export type Tool = 'dig' | 'remove'

/** Interface on top of the game canvas. It shows state and reports what the player presses. */
export class Ui {
  private readonly root: HTMLElement
  private readonly shown = new Map<string, string>()
  private sheet: Sheet | null = null
  private message = ''
  private pressed: string | null = null
  private lastStock: Record<string, number> = {}

  constructor(
    parent: HTMLElement,
    private readonly onAction: (action: string) => void,
  ) {
    this.root = document.createElement('div')
    this.root.id = 'ui'
    this.root.innerHTML = `
      <header><div class="stock" data-part="stock"></div>
        <div class="tools"><button class="round" data-act="mute" data-part="mute"></button>
        <button class="round" data-act="open:menu" aria-label="Menu">${pic('menu')}</button></div></header>
      <div class="say" data-part="say" role="status"></div>
      <footer>
        <div class="switch" data-part="switch"></div>
        <button class="btn dam" data-act="open:dam" data-part="dam"></button>
        <button class="round big" data-act="open:friends" aria-label="Friends">${pic('friends')}</button>
      </footer>
      <div class="scrim" data-act="close" data-part="scrim"></div>
      <section class="sheet" data-part="sheet" role="dialog" aria-modal="true" aria-label="Details" inert>
        <button class="round close" data-act="close" aria-label="Close">${pic('close')}</button><div data-part="content"></div></section>`
    parent.append(this.root)

    // Compare where a press starts and ends, because the content may refresh in between.
    this.root.addEventListener('pointerdown', (e) => (this.pressed = actionOf(e.target)))
    this.root.addEventListener('pointerup', (e) => {
      const target = document.elementFromPoint(e.clientX, e.clientY)
      const action = actionOf(target)
      if (action && action === this.pressed) this.act(action, target)
      this.pressed = null
    })
    // Keyboard presses arrive as clicks without a pointer.
    this.root.addEventListener('click', (e) => e.detail === 0 && this.act(actionOf(e.target), e.target))
    window.addEventListener('keydown', (e) => e.key === 'Escape' && this.close())
  }

  get isOpen(): boolean {
    return this.sheet !== null
  }

  open(sheet: Sheet, message = ''): void {
    this.sheet = sheet
    this.message = message
    this.part('sheet').inert = false
    this.part('sheet').classList.toggle('hello', sheet === 'hello')
    this.root.classList.add('open')
  }

  close(): void {
    // Olive waits for an answer.
    if (this.sheet === 'hello') return
    this.dismiss()
  }

  dismiss(): void {
    this.sheet = null
    this.part('sheet').inert = true
    this.root.classList.remove('open')
  }

  update(state: BaseState, tool: Tool, hint: Hint): void {
    // Dishes are shown in the kitchen, the barn and with the animals.
    const known = RAW_GOODS.filter((g) => state.damLevel > 1 || g === 'log' || g === 'plank')
    this.set('stock', known.map((g) => `<span class="pill" data-good="${g}">${pic(g, '', NAMES[g])}<b>${state.stock[g]}</b></span>`).join(''))
    for (const good of known) {
      const now = state.stock[good]
      if (now > (this.lastStock[good] ?? now)) this.pop(this.part('stock').querySelector(`[data-good="${good}"]`))
      this.lastStock[good] = now
    }

    this.set('say', `${pic(hint.who)}<p>${hint.text}</p>`, true)
    this.set('mute', pic(isMuted() ? 'mute' : 'sound', '', isMuted() ? 'Turn sound on' : 'Turn sound off'))
    const choice = (name: Tool, icon: 'shovel' | 'fill', label: string) =>
      `<button data-act="tool:${name}" aria-pressed="${tool === name}">${pic(icon)}<span>${label}</span></button>`
    this.set('switch', choice('dig', 'shovel', 'Dig') + choice('remove', 'fill', 'Fill'))

    const cost = damCost(state)
    this.set('dam', `${pic('dam')}<span>${cost ? 'Raise dam' : 'Dam complete'}<em>${cost ? price(state, cost) : 'Level 3'}</em></span>`)
    this.part('dam').classList.toggle('ready', cost !== null && canPay(state, cost))

    if (!this.sheet) return
    this.set('content', sheetHtml(this.sheet, state, this.message))
    const bar = this.root.querySelector<HTMLElement>('.bar i')
    const { cooking, secondsLeft } = state.kitchen
    if (bar && cooking) bar.style.width = `${100 - (secondsLeft / BALANCE.recipes[cooking].seconds) * 100}%`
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
    else if (action.startsWith('open:')) this.open(action.slice(5) as Sheet)
    else this.onAction(action)
  }

  /** Update a part only when its content changed. */
  private set(name: string, html: string, animate = false): void {
    if (this.shown.get(name) === html) return
    this.shown.set(name, html)
    this.part(name).innerHTML = html
    if (animate) this.pop(this.part(name), 1.03)
  }

  private pop(element: Element | null, size = 1.16): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    element?.animate([{ scale: 1 }, { scale: size }, { scale: 1 }], { duration: 220, easing: 'ease-out' })
  }

  private part(name: string): HTMLElement {
    return this.root.querySelector<HTMLElement>(`[data-part="${name}"]`)!
  }
}

const actionOf = (target: EventTarget | null): string | null =>
  target instanceof Element ? (target.closest('[data-act]')?.getAttribute('data-act') ?? null) : null
