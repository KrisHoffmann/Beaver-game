import { BALANCE } from '../sim/balance'
import { canPay, damCost, isActive, otterHere, storageCap, type BaseState, type Building } from '../sim/base'
import { JOBS, type Beaver } from '../sim/beaver'
import { countOf, limitOf, upgradeCost } from '../sim/build'
import { BUILDINGS, BUILDING_KINDS, DECOR, DECOR_KINDS } from '../sim/catalog'
import { chiefComes, packSize, rewardFor } from '../sim/raid'
import { DISHES, FAVOURITE, GOODS, type Amounts, type Dish, type Friend } from '../sim/goods'
import { missing } from '../sim/status'
import { beaverPic, pic, sign } from './pics'
import { BUILDING_WORDS, DECOR_WORDS, GOOD_NAMES, JOB_WORDS, LODGE_NEXT } from './words'

export type Sheet = 'build' | 'dam' | 'village' | 'otter' | 'menu' | 'hello' | 'welcome' | 'night' | 'dawn' | `building:${number}` | `beaver:${number}`

export function price(state: BaseState, cost: Amounts): string {
  return GOODS.filter((good) => cost[good])
    .map((good) => `<span class="chip ${state.stock[good] >= cost[good]! ? 'ok' : ''}">${pic(good, '', GOOD_NAMES[good])}<b>${cost[good]}</b></span>`)
    .join('')
}
const button = (action: string, label: string, enabled = true, kind = 'go') =>
  `<button class="btn ${kind}" data-act="${action}" ${enabled ? '' : 'aria-disabled="true"'}>${label}</button>`
const title = (text: string, sub = '') => `<h2>${text}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}`
const head = (picture: string, text: string, sub: string) => `<div class="head">${pic(picture)}<div>${title(text, sub)}</div></div>`
const hearts = (count: number) =>
  `<div class="hearts" role="img" aria-label="${count} of ${BALANCE.maxHearts} hearts">${Array.from({ length: BALANCE.maxHearts }, (_, i) => pic('heart', i < count ? '' : 'off')).join('')}</div>`

export function sheetHtml(sheet: Sheet, state: BaseState, message: string): string {
  const [name, id] = sheet.split(':')
  switch (name) {
    case 'build': return build(state)
    case 'dam': return dam(state)
    case 'night': return night(state)
    case 'dawn': return dawn(state)
    case 'village': return village(state)
    case 'otter': return otter(state)
    case 'building': {
      const found = state.buildings.find((b) => b.id === Number(id))
      return found ? building(state, found) : ''
    }
    case 'beaver': {
      const found = state.beavers.find((b) => b.id === Number(id))
      return found ? beaver(found) : ''
    }
    case 'menu':
      return title('Start over?', 'This erases your village on this device.') +
        `<div class="row">${button('close', 'Keep playing')}${button('reset', 'Start a new game', true, 'danger')}</div>`
    case 'hello':
      return head('otter', 'Hi! I’m Olive.', '“Your lake is finally deep enough for an otter. May I stay? I’ll catch fish for everyone, and all I dream of is a warm fish pie.”') +
        `<div class="row">${button('greet', 'Welcome home, Olive!')}</div>`
    default:
      return head('beaver-helper-1-1', 'Welcome back!', message) + `<div class="row">${button('close', 'Let’s go')}</div>`
  }
}

function build(state: BaseState): string {
  const cards = BUILDING_KINDS.filter((k) => k !== 'holt').map((kind) => {
    const cost = BUILDINGS[kind].costs[0]!
    const [count, limit] = [countOf(state, kind), limitOf(state, kind)]
    const later = BUILDINGS[kind].limit.findIndex((n) => n > count)
    const full = count >= limit
    const note = full ? (later < 0 ? 'All built' : `Dam level ${later + 1}`) : `${count}/${limit}`
    return `<button class="tile" data-act="place:${kind}" ${full || !canPay(state, cost) ? 'aria-disabled="true"' : ''}>
      <i>${note}</i>${pic(`${kind}1`)}<b>${BUILDING_WORDS[kind].name}</b><div class="chips">${full ? '' : price(state, cost)}</div></button>`
  })
  const decor = DECOR_KINDS.map((kind) =>
    `<button class="tile small" data-act="decor:${kind}" ${canPay(state, DECOR[kind]) ? '' : 'aria-disabled="true"'}>${pic(kind)}<b>${DECOR_WORDS[kind].name}</b><div class="chips">${price(state, DECOR[kind])}</div></button>`)
  return title('Build') + `<div class="tiles">${cards.join('')}</div><h3 class="part">Walls, paths and decoration</h3><div class="tiles">${decor.join('')}</div>`
}

function building(state: BaseState, b: Building): string {
  const { name, about } = BUILDING_WORDS[b.kind]
  const cost = upgradeCost(b)
  const level = Math.max(1, b.level)
  const trouble = b.level === 0 ? '' : problem(state, b)
  const stars = b.kind === 'holt' ? '' : `<div class="gauge" role="img" aria-label="Level ${b.level} of ${BUILDINGS[b.kind].costs.length}">${BUILDINGS[b.kind].costs.map((_, i) => `<i class="${i < b.level ? 'on' : ''}"></i>`).join('')}</div>`
  const upgrade = b.site
    ? `<div class="card"><div><h3>${b.level ? `Growing to level ${b.level + 1}` : 'Under construction'}</h3><p>Beavers without another trade are bringing material.</p></div><div class="bar"><i style="width:${(b.site.done / b.site.trips) * 100}%"></i></div></div>`
    : cost
      ? `<div class="card">${pic(`${b.kind}${b.level + 1}`, 'big')}<div><h3>Level ${b.level + 1}</h3><p>${next(b)}</p><div class="chips">${price(state, cost)}</div></div>${button(`upgrade:${b.id}`, 'Upgrade', canPay(state, cost))}</div>`
      : ''
  return head(`${b.kind}${level}`, name, about) + stars + (trouble ? `<p class="wish">${trouble}</p>` : '') +
    (b.kind === 'lodge' ? state.beavers.filter((o) => o.home === b.id).map(member).join('') : '') +
    (b.kind === 'barn' ? shelf(state) : '') + (b.kind === 'kitchen' && b.level > 0 ? recipes(state) : '') +
    (b.kind === 'holt' && otterHere(state) ? `<div class="row">${button('open:otter', 'Visit Olive')}</div>` : '') +
    upgrade + `<div class="row">${button(`move:${b.id}`, `${sign('move')} Move`, true, 'plain')}</div>`
}

function next(b: Building): string {
  if (b.kind === 'lodge') return LODGE_NEXT[b.level - 1] ?? ''
  if (b.kind === 'barn') return `Holds ${BALANCE.barnSpace[b.level]} of everything.`
  if (b.kind === 'tower') return 'Throws harder and further.'
  return `Works ${Math.round(BALANCE.machineSpeedPerLevel * b.level * 100)}% faster than at first.`
}

export function problem(state: BaseState, b: Building): string {
  if (b.kind === 'holt' && !otterHere(state)) return 'Nobody lives here yet. Somebody might, if the lake were deeper.'
  if (b.kind === 'lodge' || b.kind === 'barn' || b.kind === 'kitchen' || b.kind === 'tower') return ''
  if (!isActive(state, b)) return 'Too dry here. Move it closer to the dam, or raise the dam.'
  const lack = missing(state, b)
  if (lack === 'in') return 'Dig a canal that brings logs here.'
  return lack === 'out' ? 'Dig a canal from here to the barn.' : ''
}

const shelf = (state: BaseState): string =>
  `<p class="sub">Room for ${storageCap(state)} of everything.</p><div class="shelf">${GOODS.map((g) => `<div>${pic(g)}<b>${state.stock[g]}</b><span>${GOOD_NAMES[g]}</span></div>`).join('')}</div>`

function recipes(state: BaseState): string {
  const { cooking, ready } = state.kitchen
  return DISHES.map((dish: Dish) => {
    const { needs, seconds } = BALANCE.recipes[dish]
    const action = ready === dish ? button('collect', 'Pick up')
      : cooking === dish ? '<div class="bar" role="progressbar" aria-label="Cooking"><i data-cooking></i></div>'
      : button(`cook:${dish}`, `Cook <small>${seconds}s</small>`, !cooking && !ready && canPay(state, needs))
    return `<div class="card">${pic(dish, 'big')}<div><h3>${GOOD_NAMES[dish]}</h3><p>${dish === FAVOURITE.otter ? 'Olive loves it' : 'Beavers love it'}</p><div class="chips">${price(state, needs)}</div></div>${action}</div>`
  }).join('')
}

function dam(state: BaseState): string {
  const cost = damCost(state)
  const after = ['Water reaches further, more buildings, and a deeper lake may attract somebody…', 'The whole valley turns green, with room for four families.'][state.damLevel - 1]
  const levels = BALANCE.waterWidth.map((_, i) => `<i class="${i < state.damLevel ? 'on' : ''}"></i>`).join('')
  return head('dam', `Dam level ${state.damLevel}`, after ?? 'As high as it goes. The whole valley has water!') + `<div class="gauge" aria-hidden="true">${levels}</div>` +
    (cost ? `<div class="row">${price(state, cost)}${button('dam', 'Raise the dam', canPay(state, cost))}</div>` : '')
}

const role = (b: Beaver): string => (b.grown ? `${JOB_WORDS[b.job].name}${b.tier > 1 ? `, ${b.tier === 3 ? 'golden' : 'leather'} gear` : ''}` : 'Too young to work')
const member = (b: Beaver): string =>
  `<button class="card tap" data-act="open:beaver:${b.id}">${pic(beaverPic(b), 'big')}<div><h3>${b.name}</h3><p>${role(b)}</p></div>${b.grown ? '<span class="more">Job</span>' : ''}</button>`

function beaver(b: Beaver): string {
  const jobs = JOBS.map((job) =>
    `<button class="tile" data-act="job:${b.id}:${job}" aria-pressed="${b.job === job}">${pic(beaverPic({ ...b, job }))}<b>${JOB_WORDS[job].name}</b><small>${JOB_WORDS[job].about}</small></button>`)
  return head(beaverPic(b), b.name, role(b)) +
    (b.grown ? `<div class="tiles two">${jobs.join('')}</div>` : '<p class="wish">Upgrade the lodge and this little one grows up.</p>')
}

function night(state: BaseState): string {
  const count = packSize(state.nights)
  const guards = state.beavers.filter((b) => b.job === 'guard' && b.grown).length
  const towers = countOf(state, 'tower')
  const row = (picture: string, name: string, about: string) => `<div class="card">${pic(picture, 'big')}<div><h3>${name}</h3><p>${about}</p></div></div>`
  return head('fox', `Night ${state.nights + 1}`, 'Foxes come for your barn. Chase most of them off to win the night. They steal goods, but never harm your village.') +
    (chiefComes(state.nights) ? row('chief', `${count} foxes, led by their chief`, 'The chief is strong, bites hard and carries a lot.') : row('fox', `${count} foxes`, 'They take the easiest way to the barn.')) +
    row('beaver-guard-1-1', `${guards} ${guards === 1 ? 'guard' : 'guards'}, ${towers} ${towers === 1 ? 'watchtower' : 'watchtowers'}`, guards + towers ? 'Walls buy them time. Canals slow foxes down.' : 'Nobody keeps watch yet! Give a beaver the guard job or build a watchtower.') +
    `<div class="row"><span>Reward</span>${price({ ...state, stock: { ...state.stock, plank: 9999, stone: 9999 } }, rewardFor(state.nights))}</div>
    <div class="row">${button('close', 'Not yet', true, 'plain')}${button('raid', 'Let night fall', !state.raid)}</div>`
}

function dawn(state: BaseState): string {
  const { report } = state
  if (!report) return ''
  const list = (amounts: Amounts) => GOODS.filter((g) => amounts[g]).map((g) => `<span class="chip">${pic(g, '', GOOD_NAMES[g])}<b>${amounts[g]}</b></span>`).join('')
  const lost = list(report.stolen)
  return head(report.won ? 'beaver-guard-3-1' : 'fox', report.won ? 'The village held!' : 'The foxes got away', `${report.chased} of ${report.total} foxes chased off.`) +
    (report.won ? `<div class="row good"><span>Reward</span>${list(report.reward)}</div>` : '') +
    (lost ? `<div class="row"><span>Stolen</span>${lost}</div>` : '<p class="wish">Not a single thing was stolen.</p>') +
    (report.won ? '' : '<p class="wish">The same night comes again when you are ready. Try a watchtower or a wall where they came in.</p>') +
    `<div class="row">${button('close', 'Good morning')}</div>`
}

function village(state: BaseState): string {
  return title('Your village', 'Every heart makes everybody work faster.') + gift(state, 'village') + state.beavers.map(member).join('') +
    (otterHere(state) ? `<button class="card tap" data-act="open:otter">${pic('otter', 'big')}<div><h3>Olive</h3><p>Fisher of the lake</p></div></button>` : '')
}
const otter = (state: BaseState): string => head('otter', 'Olive', 'Fisher of the lake. Every heart makes the canals flow faster.') + gift(state, 'otter')

function gift(state: BaseState, friend: Friend): string {
  const dish = FAVOURITE[friend]
  if (state.hearts[friend] >= BALANCE.maxHearts) return hearts(BALANCE.maxHearts)
  return `<div class="gift">${hearts(state.hearts[friend])}${button(`feed:${friend}`, `Share ${GOOD_NAMES[dish].toLowerCase()} ${pic(dish)}`, state.stock[dish] > 0)}</div>`
}
