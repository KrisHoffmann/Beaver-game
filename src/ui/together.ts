import { BALANCE } from '../sim/balance'
import { canPay } from '../sim/base'
import { SIDES, STYLES, fighters, raidCost, type Side, type Style } from '../sim/friendly'
import { GOODS, type Good } from '../sim/goods'
import type { Project } from '../online/more'
import { button, card, esc, head, list, price, title } from './bits'
import type { Social } from './colony'
import { beaverPic, pic, sign } from './pics'
import { GOOD_NAMES } from './words'

export const stars = (n: number): string => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">${sign('star')}</i>`).join('')}</span>`
const trouble = ({ online, note }: Social): string =>
  online.error ? `<p class="wish note bad" role="alert">${online.error}</p>` : note ? `<p class="wish note" role="status">${note}</p>` : ''
const help = (stage: number): string => `${Math.round(stage * BALANCE.colony.perStage * 100)}%`

/** How many of a good this player can give in one go. */
export const giftOf = (project: Project, good: Good, stock: number): number =>
  Math.max(0, Math.min(BALANCE.colony.gift, stock, (project.needs?.[good] ?? 0) - (project.given[good] ?? 0)))

export function project(social: Social): string {
  const found = social.online.more?.project
  if (!found) return title('Colony lighthouse', 'Join a colony to build it together.') + `<div class="row">${button('open:colony', 'Colony')}</div>`
  const { stage, needs, given, gifts } = found
  const { valley } = social.home.places
  const now = stage ? `Everybody in the colony works ${help(stage)} faster.` : 'Every floor makes everybody in the colony work faster.'
  const tiles = GOODS.filter((g) => needs?.[g]).map((g) => {
    const have = given[g] ?? 0
    const most = needs![g]!
    const n = giftOf(found, g, valley.stock[g])
    return `<li>${pic(g)}<div><b>${GOOD_NAMES[g]}</b> ${have} of ${most}<u><s style="width:${((have / most) * 100).toFixed(0)}%"></s></u><small>You have ${valley.stock[g]}</small></div>${have >= most ? '<b class="done">Done</b>' : button(`net:give:${g}`, `Give ${n || ''}`, n > 0 && !social.online.busy)}</li>`
  })
  const builders = gifts.length ? `<h3 class="part">Builders</h3><ul class="builders">${gifts.map((g, i) => `<li><b>${i + 1}. ${esc(g.name)}</b><span>${g.total} goods</span></li>`).join('')}</ul>` : ''
  return head(`lighthouse${stage}`, 'Colony lighthouse', `${stage} of ${BALANCE.colony.stages} floors. ${now}`) + trouble(social) +
    (needs ? `<h3 class="part">Floor ${stage + 1}: everybody works ${help(stage + 1)} faster</h3><ul class="gifts">${tiles.join('')}</ul>` : '<p class="wish">It is finished! Its light can be seen from the sea.</p>') +
    builders + `<div class="row">${button('open:colony', 'Back', true, 'plain')}</div>`
}

const SIDE_WORDS: Record<Side, string> = { west: 'Left', south: 'Below', east: 'Right' }
const STYLE_WORDS: Record<Style, { name: string; about: string; pic: string }> = {
  sneaky: { name: 'Sneaky', about: 'Quick thieves, straight to the barn', pic: 'raider-valley-0' },
  strong: { name: 'Strong', about: 'Boars take the blows and break farms', pic: 'raider-boar-0' },
  breakers: { name: 'Breakers', about: 'Rams and badgers for walls and towers', pic: 'raider-ram-0' },
}

/** Plan a raid on a friend. */
export function attack(social: Social, id: string): string {
  const to = social.online.colony?.members.find((m) => m.id === id)
  if (!to) return ''
  const { home, plan } = social
  const team = fighters(home)
  const cost = raidCost(home)
  const { valley } = home.places
  const choice = (action: string, on: boolean, inside: string) => `<button class="tile" data-act="${action}" aria-pressed="${on}">${inside}</button>`
  return title(`Raid ${esc(to.name)}`, 'For fun, among friends. Your guards dress up as raiders, and nobody is hurt or lost.') + trouble(social) +
    (team.length
      ? card(beaverPic(team[0]!), `${team.length} ${team.length === 1 ? 'guard goes' : 'guards go'} along`, `The best of all your guards, ${BALANCE.friendly.most} at most. Higher ranks are stronger.`)
      : card('beaver-guard-1-1', 'No guards yet', 'First give some animals the guard job, under Village.')) +
    `<h3 class="part">From which side?</h3><div class="tiles">${(['west', 'south', 'east'] as const).filter((s) => SIDES.includes(s)).map((s) => choice(`net:side:${s}`, plan.side === s, `<b>${SIDE_WORDS[s]}</b>`)).join('')}</div>` +
    `<h3 class="part">What kind of raid?</h3><div class="tiles">${STYLES.map((s) => choice(`net:style:${s}`, plan.style === s, `${pic(STYLE_WORDS[s].pic)}<b>${STYLE_WORDS[s].name}</b><small>${STYLE_WORDS[s].about}</small>`)).join('')}</div>` +
    `<p class="sub">You take home at most ${BALANCE.friendly.mostLoot} goods. If ${esc(to.name)} holds out, they win a prize. One raid on the same friend every 12 hours.</p>` +
    `<div class="chips">${price(valley, cost)}</div><div class="row">${button('open:colony', 'Back', true, 'plain')}${button(`net:raid:${id}`, social.online.busy ? 'One moment…' : 'Raid!', team.length > 0 && canPay(valley, cost) && !social.online.busy)}</div>`
}

/** How our own raid ended. */
export function raided(social: Social): string {
  const { visiting } = social
  const result = visiting?.result
  if (!visiting || !result) return ''
  const text = result.stars ? 'Your team is on its way home with the goods.' : `${esc(visiting.name)}’s village held out and wins a prize. Well defended!`
  return head('raider-valley-0', result.stars ? 'A good raid!' : 'Chased off!', text) + stars(result.stars) +
    (Object.keys(result.loot).length ? `<div class="chips">${list(result.loot, 'ok')}</div>` : '') + trouble(social) + `<div class="row">${button('net:home', 'Go home')}</div>`
}

/** What friends did here while we were away. */
export function raids(social: Social): string {
  const waiting = social.online.raids
  if (!waiting.length) return title('All quiet') + `<div class="row">${button('close', 'Good')}</div>`
  return title('Friends came to raid!', 'Your buildings and walls are fine. Only some goods are gone, or won.') + waiting.map((r) =>
    `<div class="card">${pic('raider-valley-0', 'big')}<div><h3>${r.stars ? `${esc(r.from)} got away with goods` : `You chased ${esc(r.from)} off!`}</h3>${stars(r.stars)}<div class="chips">${list(r.stars ? r.loot : BALANCE.friendly.prize, r.stars ? '' : 'ok')}</div></div></div>`).join('') +
    `<div class="row">${button('net:settle', 'All right!')}</div>`
}
