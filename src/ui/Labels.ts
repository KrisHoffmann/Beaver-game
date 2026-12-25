import type { BaseState } from '../sim/base'
import { BUILDINGS } from '../sim/catalog'
import { isActive, otterHere } from '../sim/base'
import type { Good } from '../sim/goods'
import { RECIPES, missing } from '../sim/status'
import type { Spot } from '../world/view'
import { starved } from '../sim/factory'
import { develop, pic } from './pics'
import { GOOD_NAMES } from './words'

interface Tag {
  element: HTMLElement
  html: string
}

/** Small signs that hang above places in the world. */
export class Labels {
  private readonly tags = new Map<string, Tag>()
  private readonly floating = new Set<{ element: HTMLElement; at: Spot }>()

  constructor(private readonly parent: HTMLElement) {}

  update(state: BaseState, screen: (spot: Spot) => { x: number; y: number }, marks: Record<number, string> = {}): void {
    const wanted = new Map<string, { html: string; at: Spot }>()
    for (const b of state.buildings) {
      const middle = BUILDINGS[b.kind].size / 2
      const at = { x: b.x + middle, y: middle * 1.5 + 0.5, z: b.y + middle }
      if (marks[b.id]) wanted.set(`${b.id}`, { at, html: `<b class="here">${marks[b.id]}</b>` })
      else if (b.site?.owed) wanted.set(`${b.id}`, { at, html: '<b class="warn">Broken</b>' })
      else if (b.site) wanted.set(`${b.id}`, { at, html: `${b.site.repair ? '<b class="warn">Repairing</b>' : ''}<div class="bar"><i style="width:${(b.site.done / b.site.trips) * 100}%"></i></div>` })
      else if (state.raid || !RECIPES[b.kind].makes.length || (b.kind === 'holt' && !otterHere(state))) continue
      else if (!isActive(state, b)) wanted.set(`${b.id}`, { at, html: '<b class="warn">Too dry</b>' })
      else {
        const lack = missing(state, b)
        if (lack) wanted.set(`${b.id}`, { at, html: `<b>${lack === 'in' ? `Needs ${RECIPES[b.kind].takes.map((g) => GOOD_NAMES[g].toLowerCase()).join(' and ')}` : 'No canal out'}</b>` })
        else if (b.kind === 'dock' && !b.ships) wanted.set(`${b.id}`, { at, html: '<b>Choose goods</b>' })
        else {
          const good = starved(b)
          if (good) wanted.set(`${b.id}`, { at, html: `<b>Waits for ${GOOD_NAMES[good].toLowerCase()}</b>` })
        }
      }
    }
    for (const f of state.raid?.foxes ?? []) {
      const part = Math.ceil((Math.max(0, f.health) / f.full) * 20) * 5
      if (part < 100 || f.chief) wanted.set(`fox${f.id}`, { at: { x: f.x + 0.5, y: f.chief ? 1.9 : 1.2, z: f.y + 0.5 }, html: `<div class="bar foe"><i style="width:${part}%"></i></div>` })
    }
    for (const [key, tag] of this.tags) {
      if (wanted.has(key)) continue
      tag.element.remove()
      this.tags.delete(key)
    }
    for (const [key, { html, at }] of wanted) {
      let tag = this.tags.get(key)
      if (!tag) {
        tag = { element: document.createElement('div'), html: '' }
        tag.element.className = 'tag'
        this.parent.append(tag.element)
        this.tags.set(key, tag)
      }
      if (tag.html !== html) tag.element.innerHTML = tag.html = html
      place(tag.element, screen(at))
    }
    for (const { element, at } of this.floating) place(element, screen(at))
  }

  /** Goods that just arrived rise up and fade. */
  float(good: Good, count: number, at: Spot): void {
    if (this.floating.size > 8) return
    const element = document.createElement('div')
    element.className = 'float'
    element.innerHTML = `<span>+${count}${pic(good)}</span>`
    develop(element)
    this.parent.append(element)
    const entry = { element, at }
    this.floating.add(entry)
    setTimeout(() => {
      element.remove()
      this.floating.delete(entry)
    }, 1000)
  }
}

const place = (element: HTMLElement, { x, y }: { x: number; y: number }): void => {
  element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
}
