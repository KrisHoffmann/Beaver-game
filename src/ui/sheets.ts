import { ART, dataUri, icons, type ArtName } from '../art'
import { BALANCE } from '../sim/balance'
import { canPay, damCost, hutCost, otterHere, type BaseState } from '../sim/base'
import { DISHES, FAVOURITE, GOODS, type Amounts, type Animal, type Dish, type Good } from '../sim/goods'

export type Sheet = 'kitchen' | 'dam' | 'beaver' | 'otter' | 'barn' | 'friends' | 'menu' | 'hello' | 'welcome'

const cache = new Map<string, string>()
/** Illustration as an <img>. Decorative unless a label is given. */
export function pic(name: ArtName | keyof typeof icons, className = '', label = ''): string {
  const art = name in ART ? ART[name as ArtName] : icons[name as keyof typeof icons]
  const src = cache.get(name) ?? dataUri(art, art.w * 3)
  cache.set(name, src)
  return `<img class="${className}" src="${src}" alt="${label}" draggable="false">`
}

export const NAMES: Record<Good, string> = {
  log: 'Logs', plank: 'Planks', fish: 'Fish', berry: 'Berries', pie: 'Fish pie', jam: 'Berry jam',
}
const PEOPLE: Record<Animal, { name: string; role: string; love: string; perk: string }> = {
  beaver: { name: 'Benny', role: 'Your dam keeper', love: 'berry jam', perk: 'plugs leaks faster' },
  otter: { name: 'Olive', role: 'Fisher of the pond', love: 'fish pie', perk: 'makes the canals flow faster' },
}

export function price(state: BaseState, cost: Amounts): string {
  return GOODS.filter((good) => cost[good])
    .map((good) => {
      const [have, need] = [state.stock[good], cost[good]!]
      return `<span class="chip ${have >= need ? 'ok' : ''}">${pic(good, '', NAMES[good])}<b>${Math.min(have, need)}/${need}</b></span>`
    })
    .join('')
}

const button = (action: string, label: string, enabled = true, kind = 'go') =>
  `<button class="btn ${kind}" data-act="${action}" ${enabled ? '' : 'aria-disabled="true"'}>${label}</button>`
const title = (text: string, sub = '') => `<h2>${text}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}`
const hearts = (count: number) =>
  `<div class="hearts" role="img" aria-label="${count} of ${BALANCE.maxHearts} hearts">${Array.from({ length: BALANCE.maxHearts }, (_, i) => pic('heart', i < count ? '' : 'off')).join('')}</div>`

export function sheetHtml(sheet: Sheet, state: BaseState, message: string): string {
  switch (sheet) {
    case 'kitchen': return kitchen(state)
    case 'dam': return dam(state)
    case 'beaver': return friend(state, 'beaver') + hut(state)
    case 'otter': return otterHere(state) ? friend(state, 'otter') : emptyHolt()
    case 'friends': return friends(state)
    case 'barn':
      return title('The barn', `Every shelf holds ${BALANCE.storageCap}. Anything extra floats on down the river.`) +
        `<div class="shelf">${GOODS.map((g) => `<div>${pic(g)}<b>${state.stock[g]}</b><span>${NAMES[g]}</span></div>`).join('')}</div>`
    case 'menu':
      return title('Start over?', 'This erases your dam, canals and friendships on this device.') +
        `<div class="row">${button('close', 'Keep playing')}${button('reset', 'Start a new game', true, 'danger')}</div>`
    case 'hello':
      return `<div class="hero">${pic('otter')}</div>` +
        title('Hi! I’m Olive.', '“Your pond is finally deep enough for an otter. May I stay? I’ll catch fish for everyone, and all I dream of is a warm fish pie.”') +
        `<div class="row">${button('greet', 'Welcome home, Olive!')}</div>`
    case 'welcome':
      return `<div class="hero">${pic('beaverHappy')}</div>` + title('Welcome back!', message) + `<div class="row">${button('close', 'Let’s go')}</div>`
  }
}

function kitchen(state: BaseState): string {
  const { built, cooking, ready } = state.kitchen
  if (!built) {
    return `<div class="hero low">${pic('kitchen')}</div>` +
      title('Build the kitchen', 'Cooks tasty dishes with goods from the barn. No canal needed.') +
      `<div class="row">${price(state, BALANCE.kitchenCost)}${button('build', 'Build', canPay(state, BALANCE.kitchenCost))}</div>`
  }
  const recipe = (dish: Dish) => {
    const { needs, seconds } = BALANCE.recipes[dish]
    const fan = dish === FAVOURITE.otter ? 'Olive' : 'Benny'
    const free = !cooking && !ready
    const action = ready === dish
      ? button('collect', 'Pick up')
      : cooking === dish
        ? '<div class="bar" role="progressbar" aria-label="Cooking"><i></i></div>'
        : button(`cook:${dish}`, `Cook <small>${seconds}s</small>`, free && canPay(state, needs))
    return `<div class="card">${pic(dish, 'big')}<div><h3>${NAMES[dish]}</h3><p>${fan}’s favourite</p><div class="chips">${price(state, needs)}</div></div>${action}</div>`
  }
  return title('Kitchen', 'Uses goods straight from the barn.') + DISHES.map(recipe).join('')
}

function dam(state: BaseState): string {
  const cost = damCost(state)
  const next = ['The otter can move in, and more land gets water.', 'The whole valley turns green, with a second sawmill.'][state.damLevel - 1]
  const levels = BALANCE.canalReach.map((_, i) => `<i class="${i < state.damLevel ? 'on' : ''}"></i>`).join('')
  return title(`Dam level ${state.damLevel}`, next ?? 'As high as it goes. The whole valley has water!') +
    `<div class="gauge" aria-hidden="true">${levels}</div>` +
    (cost ? `<div class="row">${price(state, cost)}${button('dam', 'Raise the dam', canPay(state, cost))}</div>` : '')
}

function friend(state: BaseState, animal: Animal): string {
  const who = PEOPLE[animal]
  const dish = FAVOURITE[animal]
  const full = state.hearts[animal] >= BALANCE.maxHearts
  const wish = full
    ? `${who.name} adores you!`
    : `Loves ${who.love}. Every heart ${who.perk}.`
  return `<div class="friend">${pic(state.hearts[animal] ? `${animal}Happy` : animal)}<div>${title(who.name, who.role)}${hearts(state.hearts[animal])}</div></div>` +
    `<p class="wish">${wish}</p>` +
    (full ? '' : `<div class="row">${price(state, { [dish]: 1 })}${button(`feed:${animal}`, `Give ${who.love}`, state.stock[dish] > 0)}</div>`)
}

function hut(state: BaseState): string {
  const cost = hutCost(state)
  if (!cost) return '<p class="wish">Benny’s lodge is as cosy as can be.</p>'
  return `<div class="card flat">${pic(state.hutLevel === 1 ? 'hut2' : 'hut3', 'big')}<div><h3>Improve the lodge</h3><p>Benny walks and repairs faster.</p><div class="chips">${price(state, cost)}</div></div>${button('hut', 'Improve', canPay(state, cost))}</div>`
}

const emptyHolt = () =>
  `<div class="hero low">${pic('holtEmpty')}</div>` + title('An empty holt', 'Somebody might move in if the pond were a little deeper. Raise the dam to find out who.')

function friends(state: BaseState): string {
  const row = (animal: Animal) =>
    `<button class="card tap" data-act="open:${animal}">${pic(animal, 'big')}<div><h3>${PEOPLE[animal].name}</h3><p>${PEOPLE[animal].role}</p>${hearts(state.hearts[animal])}</div></button>`
  return title('Friends', 'Cook their favourite dish to win their hearts.') + row('beaver') +
    (otterHere(state) ? row('otter') : `<div class="card unknown">${pic('otter', 'big')}<div><h3>Who could it be?</h3><p>Likes a deeper pond than this.</p></div></div>`)
}
