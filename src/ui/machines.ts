import { BALANCE } from '../sim/balance'
import { canPay, type BaseState, type Building } from '../sim/base'
import { BARRIERS, STRONGER } from '../sim/catalog'
import { needsOf, productOf, SHIPPABLE, starved } from '../sim/factory'
import type { RawGood } from '../sim/goods'
import { joined, upgradePrice } from '../sim/walls'
import { button, head, price } from './bits'
import { pic } from './pics'
import { DECOR_WORDS, GOOD_NAMES } from './words'

/** What goes in, what comes out, and how many a minute. */
export function recipe(b: Building): string {
  const product = productOf(b)
  const seconds = BALANCE.workSeconds[b.kind]
  if (!product || !seconds || !b.level) return ''
  const pace = (60 / seconds) * (1 + BALANCE.machineSpeedPerLevel * (b.level - 1))
  const show = (n: number) => (n < 10 ? n.toFixed(1).replace('.0', '') : `${Math.round(n)}`)
  const takes = (Object.entries(needsOf(b.kind)) as [RawGood, number][]).map(([g, n]) => `<span class="chip ok">${pic(g, '', GOOD_NAMES[g])}<b>${show(n * pace)}</b></span>`).join('')
  return `<div class="line">${takes ? `${takes}<b>→</b>` : ''}<span class="chip ok">${pic(product, '', GOOD_NAMES[product])}<b>${show(pace)}</b></span><small>a minute at full speed</small></div>`
}

/** Which goods a dock puts on the canal. */
export function cargo(state: BaseState, b: Building): string {
  if (b.kind !== 'dock' || !b.level) return ''
  return '<h3 class="part">Ship from the barn</h3><div class="tiles goods">' + SHIPPABLE.map((g) =>
    `<button class="tile small" data-act="cargo:${b.id}:${b.ships === g ? '' : g}" aria-pressed="${b.ships === g}">${pic(g)}<b>${GOOD_NAMES[g]}</b><small>${state.stock[g]}</small></button>`).join('') + '</div>'
}

/** Why a machine with canals still stands idle. */
export function waiting(b: Building): string {
  if (b.kind === 'dock' && b.level > 0 && !b.ships) return 'Choose what this dock ships.'
  const good = starved(b)
  return good ? `Waiting for ${GOOD_NAMES[good].toLowerCase()}. It needs both goods to work.` : ''
}

export function wall(state: BaseState, at: number): string {
  const kind = state.decor[at]
  const strength = kind && BARRIERS[kind]
  if (!kind || !strength) return ''
  const next = STRONGER[kind]
  const line = joined(state, at)
  const { name, about } = DECOR_WORDS[kind]
  if (!next) return head(kind, name, about) + '<p class="wish">As strong as it gets.</p>'
  const one = upgradePrice(kind, next)
  const whole = Object.fromEntries(Object.entries(one).map(([g, n]) => [g, n * line.length]))
  return head(kind, name, about) +
    `<div class="card">${pic(next, 'big')}<div><h3>${DECOR_WORDS[next].name}</h3><p>${(BARRIERS[next]! / strength).toFixed(1).replace('.0', '')} times as strong.</p><div class="chips">${price(state, one)}</div></div>${button(`stronger:${at}:one`, 'This one', canPay(state, one))}</div>` +
    (line.length > 1 ? `<div class="card"><div><h3>The whole line, ${line.length} pieces</h3><p>Goes on as long as there are goods.</p><div class="chips">${price(state, whole)}</div></div>${button(`stronger:${at}:all`, 'Upgrade all', canPay(state, one))}</div>` : '')
}
