import { BALANCE } from '../sim/balance'
import { canPay, canRaiseDam, damCost, damNightsLeft, isActive, otterHere, storageCap, type BaseState, type Building } from '../sim/base'
import { frontsOf } from '../sim/fronts'
import { packOf } from '../sim/pack'
import { belongs, broken, countOf, limitOf, placeCost, repairCost, unlocks, upgradeCost } from '../sim/build'
import { BUILDINGS, BUILDING_KINDS, DECOR, DECOR_KINDS, HOMES } from '../sim/catalog'
import { DISHES, FAVOURITE, GOODS, type Dish } from '../sim/goods'
import { lastStand } from '../sim/refuge'
import { chiefComes, isEarly, packSize, rewardFor } from '../sim/raid'
import { here, type Outpost, type Realm } from '../sim/realm'
import { RECIPES, missing } from '../sim/status'
import { reachOf } from '../sim/watch'
import { rubbleCost } from '../sim/walls'
import { cargo, recipe, waiting, wall } from './machines'
import { button, card, gift, head, list, price, title } from './bits'
import { help, intro, menu } from './guide'
import { lessons } from './lessons'
import { news } from './news'
import { animal, charms, guild, member, village } from './guilds'
import { account, colony, forget, leave, login, parcels, send, type Social } from './colony'
import { pic, sign } from './pics'
import { attack, project, raided, raids } from './together'
import { canal, market, season } from './trade'
import { refuge } from './refuge'
import { fallen, link, world } from './places'
import { BUILDING_WORDS, DECOR_WORDS, GOOD_NAMES, LODGE_NEXT, PLACE_WORDS } from './words'

export type Sheet = 'build' | 'dam' | 'village' | 'otter' | 'menu' | 'hello' | 'welcome' | 'night' | 'dawn' | 'walrus' | 'charms' | 'world' | 'fallen' | 'help' | 'lessons' | 'restart' | `intro:${number}` | `news:${number}` | 'market' | 'season' | 'project' | 'raids' | 'raided' | `attack:${string}` | `canal:${number}` | 'colony' | 'login' | 'account' | 'parcels' | 'leave' | 'forget' | `send:${string}` | `refuge:${string}` | `link:${string}` | `guild:${string}` | `building:${number}` | `wall:${number}` | `beaver:${number}`

export function sheetHtml(sheet: Sheet, realm: Realm, message: string, social: Social): string {
  const state = here(realm)
  const [name, id = ''] = sheet.split(':')
  switch (name) {
    case 'build': return build(state)
    case 'dam': return dam(state)
    case 'night': return night(state)
    case 'dawn': return dawn(state)
    case 'village': return village(realm, state)
    case 'guild': return guild(state, id)
    case 'charms': return charms(state)
    case 'world': return world(realm)
    case 'link': return link(realm, id as Outpost)
    case 'fallen': return fallen(realm)
    case 'refuge': return refuge(realm, id as Outpost, Boolean(social.online.colony))
    case 'market': return market(state)
    case 'season': return season(state)
    case 'canal': return canal(state, Number(id))
    case 'project': return project(social)
    case 'attack': return attack(social, id)
    case 'raided': return raided(social)
    case 'raids': return raids(social)
    case 'colony': return colony(social)
    case 'send': return send(social, id)
    case 'parcels': return parcels(social)
    case 'account': return account(social)
    case 'login': return login(social)
    case 'leave': return leave(social)
    case 'forget': return forget(social)
    case 'otter': return head('otter', 'Olive', 'Fisher of the lake. Every heart makes the canals flow faster, until you beat the next chief in the valley.') + gift(state, 'otter')
    case 'walrus': return head('walrus', 'Wally', 'Clam diver, and he knows all about wolves. Every heart makes guards and watchtowers stronger everywhere, until you beat the next chief in the valley. The kitchen in the valley makes his clam stew.') + gift(realm.places.valley, 'walrus')
    case 'wall': return wall(state, Number(id))
    case 'building': {
      const found = state.buildings.find((b) => b.id === Number(id))
      return found ? building(realm, state, found) : ''
    }
    case 'beaver': {
      const found = state.beavers.find((b) => b.id === Number(id))
      return found ? animal(found) : ''
    }
    case 'menu': return menu(state.place === 'valley')
    case 'help': return help()
    case 'news': return news(Number(id), realm.places.valley)
    case 'lessons': return lessons(state, Boolean(realm.places.cave))
    case 'intro': return intro(Number(id), realm.places.valley.buildings.some((b) => b.kind === 'sawmill'))
    case 'restart':
      return title('Start over?', social.online.name ? 'This erases your village, here and online.' : 'This erases your village on this device.') +
        `<div class="row">${button('close', 'Keep playing')}${button('reset', 'Start a new game', true, 'danger')}</div>`
    case 'hello':
      return head('otter', 'Hi! I’m Olive.', '“Your lake is finally deep enough for an otter. May I stay? I’ll catch fish for everyone, and all I dream of is a warm fish pie.”') +
        `<div class="row">${button('greet', 'Welcome home, Olive!')}</div>`
    default:
      return head('beaver-helper-1-1', 'Welcome back!', message) + `<div class="row">${button('close', 'Let’s go')}</div>`
  }
}

function build(state: BaseState): string {
  const cards = BUILDING_KINDS.filter((k) => k !== 'holt' && k !== 'walrus' && belongs(state, k)).map((kind) => {
    const cost = placeCost(state, kind)
    const [count, limit] = [countOf(state, kind), limitOf(state, kind)]
    const later = BUILDINGS[kind].limit.findIndex((n) => n > count)
    const full = count >= limit
    const note = full ? (later < 0 ? 'All built' : `Dam level ${later + 1}`) : `${count}/${limit}`
    return `<button class="tile" data-act="place:${kind}" ${full || !canPay(state, cost) ? 'aria-disabled="true"' : ''}>
      <i>${note}</i>${pic(`${kind}1`)}<b>${BUILDING_WORDS[kind].name}</b><div class="chips">${full ? '' : price(state, cost)}</div></button>`
  })
  const decor = DECOR_KINDS.map((kind) =>
    `<button class="tile small" data-act="decor:${kind}" ${canPay(state, DECOR[kind]) ? '' : 'aria-disabled="true"'}>${pic(kind)}<b>${DECOR_WORDS[kind].name}</b><div class="chips">${price(state, DECOR[kind])}</div></button>`)
  return title('Build', 'The first of a kind is cheap. Every next one costs more.') + `<div class="tiles">${cards.join('')}</div><h3 class="part">Walls, paths and decoration</h3><div class="tiles">${decor.join('')}</div>`
}

function building(realm: Realm, state: BaseState, b: Building): string {
  const { name, about } = BUILDING_WORDS[b.kind]
  const cost = upgradeCost(b)
  const level = Math.max(1, b.level)
  const trouble = b.level === 0 ? '' : problem(state, b)
  const stars = !BUILDINGS[b.kind].costs[1] ? '' : `<div class="gauge" role="img" aria-label="Level ${b.level} of ${BUILDINGS[b.kind].costs.length}">${BUILDINGS[b.kind].costs.map((_, i) => `<i class="${i < b.level ? 'on' : ''}"></i>`).join('')}</div>`
  const upgrade = b.site?.owed
    ? `<div class="card"><div><h3>Broken by raiders</h3><p>It does nothing until it is repaired.</p><div class="chips">${price(state, repairCost(b))}</div></div>${button(`repair:${b.id}`, 'Repair', canPay(state, repairCost(b)))}</div>`
    : b.site
    ? `<div class="card"><div><h3>${b.site.repair ? 'Being repaired' : b.level ? `Growing to level ${b.level + 1}` : 'Under construction'}</h3><p>Helpers and builders are bringing material.</p></div><div class="bar"><i style="width:${(b.site.done / b.site.trips) * 100}%"></i></div></div>`
    : cost
      ? `<div class="card">${pic(`${b.kind}${b.level + 1}`, 'big')}<div><h3>Level ${b.level + 1}</h3><p>${next(b)}</p><div class="chips">${price(state, cost)}</div></div>${button(`upgrade:${b.id}`, 'Upgrade', canPay(state, cost))}</div>`
      : ''
  return head(`${b.kind}${level}`, name, about) + stars + (trouble ? `<p class="wish">${trouble}</p>` : '') + range(b) + recipe(b) + cargo(state, b) +
    (HOMES[b.kind] ? state.beavers.filter((o) => o.home === b.id).map(member).join('') : '') +
    (b.kind === 'barn' ? shelf(state) : '') + (b.kind === 'kitchen' && b.level > 0 ? recipes(realm, state) : '') +
    (b.kind === 'holt' && otterHere(state) ? `<div class="row">${button('open:otter', 'Visit Olive')}</div>` : '') +
    (b.kind === 'walrus' ? `<div class="row">${button('open:walrus', 'Visit Wally')}</div>` : '') +
    (b.kind === 'guild' && b.level > 0 ? `<div class="row">${button('open:village', 'See all guilds')}</div>` : '') +
    upgrade + `<div class="row">${button(`move:${b.id}`, `${sign('move')} Move`, true, 'plain')}${button(`turn:${b.id}`, `${sign('turn')} Turn`, true, 'plain')}</div>`
}

const range = (b: Building): string => {
  const reach = reachOf(b.kind, b.level)
  return reach ? `<p class="wish">Reaches <b>${reach} tiles</b>. The circle on the ground shows how far; outside it, this building does nothing.</p>` : ''
}

function next(b: Building): string {
  if (HOMES[b.kind]) return LODGE_NEXT[b.level - 1] ?? ''
  if (b.kind === 'barn') return `Holds ${BALANCE.barnSpace[b.level]} of everything.`
  const reach = reachOf(b.kind, b.level + 1)
  if (reach) return `${b.kind === 'hive' ? 'More bees' : b.kind === 'beacon' ? 'A brighter fire' : 'Throws harder'}, and reaches ${reach} tiles.`
  if (b.kind === 'guild') return `Guilds can reach level ${(b.level + 1) * BALANCE.guild.levelsPerHall}.`
  return `Works ${Math.round(BALANCE.machineSpeedPerLevel * b.level * 100)}% faster than at first.`
}

const needed = (b: Building): string => RECIPES[b.kind].takes.map((g) => GOOD_NAMES[g].toLowerCase()).join(' and ')

export function problem(state: BaseState, b: Building): string {
  if (b.kind === 'holt' && !otterHere(state)) return 'Nobody lives here yet. Somebody might, if the lake were deeper.'
  if (!RECIPES[b.kind].makes.length || b.site?.repair) return ''
  if (!isActive(state, b)) return 'Too dry here. Move it closer to the dam, or raise the dam.'
  const lack = missing(state, b)
  if (lack === 'in') return `Dig a canal that brings ${needed(b)} here.`
  return lack === 'out' ? `Dig a canal from here to ${b.kind === 'dock' ? 'the machine that needs it' : 'the barn or the next machine'}.` : waiting(b)
}

const shelf = (state: BaseState): string =>
  `<p class="sub">Room for ${storageCap(state)} of everything.</p><div class="shelf">${GOODS.map((g) => `<div>${pic(g)}<b>${state.stock[g]}</b><span>${GOOD_NAMES[g]}</span></div>`).join('')}</div>`

function recipes(realm: Realm, state: BaseState): string {
  const { cooking, ready, again } = state.kitchen
  return DISHES.filter((d) => d !== 'stew' || realm.places.snow || state.stock.stew).map((dish: Dish) => {
    const { needs, seconds } = BALANCE.recipes[dish]
    const action = ready === dish ? button('collect', 'Pick up')
      : cooking === dish ? '<div class="bar" role="progressbar" aria-label="Cooking"><i data-cooking></i></div>'
      : button(`cook:${dish}`, `Cook <small>${seconds}s</small>`, !cooking && !ready && canPay(state, needs))
    return `<div class="card">${pic(dish, 'big')}<div><h3>${GOOD_NAMES[dish]}</h3><p>${dish === FAVOURITE.otter ? 'Olive loves it' : dish === FAVOURITE.walrus ? 'Wally loves it' : 'The village loves it'}</p><div class="chips">${price(state, needs)}</div></div>${action}${button(`keep:${dish}`, again === dish ? 'Stop cooking this' : 'Keep cooking this', true, 'plain wide')}</div>`
  }).join('')
}

function dam(state: BaseState): string {
  const cost = damCost(state)
  const nights = damNightsLeft(state)
  const after = ['Water reaches further, more buildings, and a deeper lake may attract somebody…', 'The whole valley turns green, with room for eight families.',
    'Workshops and loading docks: the first long production line. Bigger barns and more towers.', 'Banners on the dam, and a smithy for tools. But thieves will come by daylight too, so keep somebody on watch.', 'A golden dam with crystal lights, and a wheelwright.', 'A band of gold along the whole dam.', 'Crystals on the crest.', 'The golden beaver! The pride of the whole valley.'][state.damLevel - 1]
  const levels = BALANCE.waterWidth.map((_, i) => `<i class="${i < state.damLevel ? 'on' : ''}"></i>`).join('')
  return head('dam', `Dam level ${state.damLevel}`, after ?? 'As high as it goes. The whole valley has water!') + `<div class="gauge" aria-hidden="true">${levels}</div>` +
    (cost && nights ? `<p class="wish">First survive ${nights} more ${nights === 1 ? 'night' : 'nights'}. A bigger village must be able to defend itself.</p>` : '') +
    (cost ? `<div class="row">${price(state, cost)}${button('dam', 'Raise the dam', canRaiseDam(state))}</div>` : '') +
    (cost ? `<h3 class="part">New at level ${state.damLevel + 1}</h3><div class="tiles goods">${unlocks(state).map((u) => `<div class="tile small still ${u.fresh ? 'fresh' : ''}">${pic(`${u.kind}1`)}<b>${BUILDING_WORDS[u.kind].name}</b><small>${u.fresh ? 'New!' : `${u.more} more`}</small></div>`).join('')}</div>` : '')
}

/** Where they will come from, so the player can prepare. */
function tracks(state: BaseState): string {
  const names = { west: 'left', east: 'right', south: 'bottom' }
  const sides = frontsOf(state).map((f) => names[f.side])
  return sides.length ? `<p class="wish">Fresh tracks at the <b>${sides.join(', ').replace(/, (?=[^,]*$)/, ' and ')}</b> of the map. The orange marks on the small map show where.</p>` : ''
}

function night(state: BaseState): string {
  const pack = packOf(state, packSize(state))
  const guards = state.beavers.filter((b) => b.job === 'guard' && b.grown).length
  const towers = countOf(state, 'tower')
  const words = PLACE_WORDS[state.place]
  const raiders = words.raiders.toLowerCase()
  const home = state.place === 'valley'
  return head(words.raider, `Night ${state.nights + 1}`, `${words.raiders} come out of the woods. Chase most of them off to win. ${home ? 'What they break stops working until you repair it. Your home never falls.' : `This outpost falls after ${state.hold} more lost ${state.hold === 1 ? 'night' : 'nights'} in a row. They come by themselves too, every hour of play.`}`) +
    (chiefComes(state.nights) ? card(words.chief, `${pack.thief} ${raiders}, led by their chief`, 'The chief is strong. Beat it, and you may choose a village charm.') : card(words.raider, `${pack.thief} ${raiders}`, 'They steal from your barn.')) +
    (pack.boar ? card('raider-boar', `${pack.boar} ${pack.boar === 1 ? 'boar' : 'boars'}`, 'Strong but slow. They break sawmills, farms and kitchens.') : '') +
    (pack.badger ? card('raider-badger', `${pack.badger} ${pack.badger === 1 ? 'badger' : 'badgers'}`, 'They get through walls quickly and break watchtowers.') : '') +
    (pack.ram ? card('raider-ram', `${pack.ram} ${pack.ram === 1 ? 'ram' : 'rams'}`, 'They knock down walls so the rest can walk in. Iron and crystal walls hold them longer.') : '') +
    tracks(state) +
    card('beaver-guard-1-1', `${guards} ${guards === 1 ? 'guard' : 'guards'}, ${towers} ${towers === 1 ? 'watchtower' : 'watchtowers'}`, guards + towers ? 'Walls buy them time. Canals slow raiders down.' : 'Nobody keeps watch yet! Give a beaver the guard job or build a watchtower.') +
    `<div class="row"><span>${isEarly(state) ? `Reward, +${BALANCE.outpost.earlyBonus * 100}% for calling them early` : 'Reward'}</span>${list(rewardFor(state), 'ok')}</div>
    <div class="row">${button('close', 'Not yet', true, 'plain')}${button('raid', 'Let night fall', !state.raid)}</div>`
}

/** One button for everything that is broken. */
function repairs(state: BaseState): string {
  const all = broken(state).map(repairCost)
  if (!all.length) return ''
  const total = { log: all.reduce((n, c) => n + (c.log ?? 0), 0), stone: all.reduce((n, c) => n + (c.stone ?? 0), 0) }
  return `<div class="row">${price(state, total)}${button('repair:all', 'Repair all', all.some((c) => canPay(state, c)))}</div>`
}

function dawn(state: BaseState): string {
  const { report } = state
  if (!report) return ''
  const words = PLACE_WORDS[state.place]
  const lost = list(report.stolen)
  return head(report.won ? 'beaver-guard-3-1' : words.raider, report.won ? 'You held the night!' : `The ${words.raiders.toLowerCase()} got away`, `${report.chased} of ${report.total} raiders chased off.`) +
    (report.won ? `<div class="row good"><span>Reward</span>${list(report.reward)}</div>` : '') +
    (lost ? `<div class="row"><span>Stolen</span>${lost}</div>` : '<p class="wish">Not a single thing was stolen.</p>') +
    (report.damaged ? `<p class="wish">${report.damaged === 1 ? 'One building is' : `${report.damaged} buildings are`} broken${broken(state).length ? ' and must be repaired.' : '. Your animals are repairing.'}</p>` : '') + repairs(state) + (state.rubble.length ? `<div class="row"><span>${state.rubble.length} pieces of wall broke</span>${price(state, rubbleCost(state))}${button('rebuild', 'Rebuild walls')}</div>` : '') +
    (report.won && state.place === 'valley' && chiefComes(state.nights - 1) ? '<p class="wish">The feast is over and all hearts are empty again. Time to cook!</p>' : '') +
    (!report.won && state.place !== 'valley' ? `<p class="wish"><b>This outpost falls after ${state.hold} more lost ${state.hold === 1 ? 'night' : 'nights'} in a row.</b></p>` : '') +
    (report.won ? '' : '<p class="wish">The same night comes again when you are ready. Try a watchtower or a wall where they came in.</p>') +
    `<div class="row">${state.shared.offer ? button('open:charms', 'Choose a charm') : !report.won && lastStand(state) ? button(`open:refuge:${state.place}`, 'Who do we save?') : button('close', 'Good morning')}</div>`
}
