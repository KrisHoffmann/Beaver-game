import { BALANCE } from '../sim/balance'
import { canPay, type BaseState } from '../sim/base'
import { forkSides } from '../sim/forks'
import { RAW_GOODS } from '../sim/goods'
import type { Dir } from '../sim/map'
import { untilCharm } from '../sim/market'
import { SEASONS, seasonOf, secondsLeft, type Season } from '../sim/season'
import { button, head, list, price, title } from './bits'
import { pic, sign } from './pics'
import { GOOD_NAMES } from './words'

/** What traders ask for and pay. */
export function market(state: BaseState): string {
  const { orders, done } = state.market
  const left = untilCharm(state)
  const about = `Traders pay with ore. ${left === 1 ? 'The next order also earns a charm!' : `After ${left} more orders you also choose a charm.`}`
  const rows = orders.map((o) =>
    `<div class="card order"><div><p>They ask</p><div class="chips">${price(state, o.wants)}</div></div><div><p>They pay</p><div class="chips">${list(o.gives, 'ok')}</div></div>
      <div class="wide two">${button(`decline:${o.id}`, 'No thanks', true, 'plain')}${button(`order:${o.id}`, 'Trade', canPay(state, o.wants))}</div></div>`)
  return head('boat', 'Trading boat', about) + (rows.join('') || '<p class="wish">The boat is out on the river. It will be back in a moment with new orders.</p>') +
    `<p class="sub">Orders wait as long as you like. ${done ? `You filled ${done} so far.` : 'Goods come straight out of the barn.'}</p>`
}

export const SEASON_WORDS: Record<Season, { name: string; about: string }> = {
  spring: { name: 'Spring', about: 'Everything starts to grow again. Nurseries and gardens are a little faster.' },
  summer: { name: 'Summer', about: 'Long, calm days. Everything grows as usual.' },
  autumn: { name: 'Autumn', about: 'Harvest time! Nurseries and gardens grow much faster. Fill your barns before winter.' },
  winter: { name: 'Winter', about: 'Nurseries and gardens grow at half speed, and your animals eat more. Live from what you stored.' },
}
const share = (n: number): string => `${Math.round(n * 100)}%`

export function season(state: BaseState): string {
  const now = seasonOf(state)
  const next = SEASONS[(SEASONS.indexOf(now) + 1) % 4]!
  const { farm, appetite } = BALANCE.season
  return title(SEASON_WORDS[now].name, SEASON_WORDS[now].about) +
    SEASONS.map((s) => `<div class="card season ${s === now ? 'now' : ''}">${sign(s)}<div><h3>${SEASON_WORDS[s].name}${s === now ? ', now' : ''}</h3><p>Farms ${share(farm[s])}, appetite ${share(appetite[s])}</p></div></div>`).join('') +
    `<p class="wish">${SEASON_WORDS[next].name} comes in ${Math.ceil(secondsLeft(state) / 60)} min. The year only passes while you play.</p>`
}

const SIDES: Record<Dir, string> = { 0: 'Up', 1: 'Right', 2: 'Down', 3: 'Left' }

/** A piece of canal: split it, and choose what goes to the side. */
export function canal(state: BaseState, at: number): string {
  const found = state.canals[at]
  if (!found) return ''
  const { fork } = found
  const sides = forkSides(state, at)
  if (!fork) {
    return head('splitter', 'Split this canal', 'A splitter sends goods two ways: in turns, or one kind to the side.') +
      (sides.length
        ? `<p class="sub">Which way is the side?</p><div class="row">${sides.map((d) => button(`fork:${at}:${d}`, SIDES[d])).join('')}</div>`
        : `<p class="wish">Choose Canal, start on this spot and drag to the side. The splitter comes by itself.</p><div class="row">${button('mode:dig', 'Dig')}</div>`)
  }
  const [side, main] = [SIDES[fork.dir].toLowerCase(), SIDES[found.dir].toLowerCase()]
  const about = fork.only ? `${GOOD_NAMES[fork.only]} goes ${side}. Everything else goes ${main}.` : `Goods take turns: one goes ${side}, the next goes ${main}. When one way is full, all go the other way.`
  const tile = (good: string, picture: string, name: string, on: boolean) => `<button class="tile small" data-act="filter:${at}:${good}" aria-pressed="${on}">${picture}<b>${name}</b></button>`
  return head('splitter', 'Splitter', about) + `<h3 class="part">What goes ${side}?</h3><div class="tiles goods">` +
    tile('', pic('splitter'), 'In turns', !fork.only) + RAW_GOODS.map((g) => tile(g, pic(g), GOOD_NAMES[g], fork.only === g)).join('') + '</div>' +
    `<h3 class="part">Take the splitter away</h3><div class="row">${button(`fork:${at}:`, `All goes ${main}`, true, 'plain')}${button(`reroute:${at}`, `All goes ${side}`, true, 'plain')}</div>`
}
