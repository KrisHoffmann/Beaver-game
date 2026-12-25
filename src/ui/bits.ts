import { BALANCE } from '../sim/balance'
import type { BaseState } from '../sim/base'
import { FAVOURITE, GOODS, type Amounts, type Friend } from '../sim/goods'
import { heartCost } from '../sim/kitchen'
import { pic } from './pics'
import { GOOD_NAMES } from './words'

/** Text that somebody typed must never become part of the page. */
export const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export const field = (name: string, label: string, fill: string, most: number, value = ''): string =>
  `<label class="field"><span>${label}</span><input name="${name}" type="${name === 'password' || name === 'email' ? name : 'text'}" autocomplete="${fill}" maxlength="${most}" value="${esc(value)}" autocapitalize="${name === 'name' || name === 'colony' ? 'words' : 'off'}" spellcheck="false" enterkeyhint="go"></label>`
/** Small pieces that all sheets are made of. */
export const price = (state: BaseState, cost: Amounts): string =>
  GOODS.filter((good) => cost[good])
    .map((good) => `<span class="chip ${state.stock[good] >= cost[good]! ? 'ok' : ''}">${pic(good, '', GOOD_NAMES[good])}<b>${cost[good]}</b></span>`)
    .join('')
/** Amounts without comparing them to what is in stock. */
export const list = (amounts: Amounts, look = ''): string =>
  GOODS.filter((g) => amounts[g]).map((g) => `<span class="chip ${look}">${pic(g, '', GOOD_NAMES[g])}<b>${amounts[g]}</b></span>`).join('')
export const button = (action: string, label: string, enabled = true, kind = 'go'): string =>
  `<button class="btn ${kind}" data-act="${action}" ${enabled ? '' : 'aria-disabled="true"'}>${label}</button>`
export const title = (text: string, sub = ''): string => `<h2>${text}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}`
export const head = (picture: string, text: string, sub: string): string => `<div class="head">${pic(picture)}<div>${title(text, sub)}</div></div>`
export const gauge = (level: number, most: number): string =>
  `<div class="gauge" role="img" aria-label="Level ${level} of ${most}">${Array.from({ length: most }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</div>`
export const card = (picture: string, name: string, about: string, extra = ''): string =>
  `<div class="card">${pic(picture, 'big')}<div><h3>${name}</h3><p>${about}</p></div>${extra}</div>`

const hearts = (count: number) =>
  `<div class="hearts" role="img" aria-label="${count} of ${BALANCE.maxHearts} hearts">${Array.from({ length: BALANCE.maxHearts }, (_, i) => pic('heart', i < count ? '' : 'off')).join('')}</div>`

/** Dishes always come from the kitchen in the valley. */
export function gift(valley: BaseState, friend: Friend): string {
  const dish = FAVOURITE[friend]
  if (valley.hearts[friend] >= BALANCE.maxHearts) return `${hearts(BALANCE.maxHearts)}<p class="wish">Feast! Full hearts give extra help, until you beat the next chief in the valley.</p>`
  const needs = heartCost(valley, friend)[dish] ?? 1
  return `<div class="gift">${hearts(valley.hearts[friend])}${button(`feed:${friend}`, `Share ${needs} ${pic(dish)}`, valley.stock[dish] >= needs)}<p class="sub">${GOOD_NAMES[dish]}: you have ${valley.stock[dish]}, the next heart asks for ${needs}. Every heart takes more, and five make a feast.</p></div>`
}
