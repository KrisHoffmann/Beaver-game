import { BALANCE } from '../sim/balance'
import { canPay, otterHere, type BaseState } from '../sim/base'
import { JOBS, type Beaver } from '../sim/beaver'
import { CHARMS, type CharmId } from '../sim/charms'
import { isHungry } from '../sim/hunger'
import type { Realm } from '../sim/realm'
import { TALENTS, TRADES, guildCost, guildMost, hallLevel, rankBoost, rankOf, type Trade } from '../sim/village'
import { button, esc, gauge, gift, head, price, title } from './bits'
import { beaverPic, pic, sign } from './pics'
import { CHARM_WORDS, GUILD_WORDS, JOB_WORDS, PLACE_WORDS, RANKS, SPECIES_WORDS } from './words'

const practiceOf = (b: Beaver, trade: Trade): number => b.practice[trade] ?? 0
const role = (b: Beaver): string => {
  if (!b.grown) return `Young ${SPECIES_WORDS[b.species].name.toLowerCase()}`
  const rank = b.job === 'helper' ? 0 : rankOf(practiceOf(b, b.job))
  return `${rank ? `${RANKS[rank]} ` : ''}${rank ? JOB_WORDS[b.job].name.toLowerCase() : JOB_WORDS[b.job].name}`
}
/** The trade an animal knows best. */
export function best(b: Beaver): string {
  const trade = [...TRADES].sort((x, y) => practiceOf(b, y) - practiceOf(b, x))[0]!
  const rank = rankOf(practiceOf(b, trade))
  return `${SPECIES_WORDS[b.species].name}. ${rank ? `${RANKS[rank]} ${JOB_WORDS[trade].name.toLowerCase()}` : 'No special skills yet'}`
}
const foodBar = (b: Beaver): string =>
  b.grown && b.food < 1 ? `<div class="food ${isHungry(b) ? 'low' : ''}" role="img" aria-label="${Math.round(b.food * 100)}% fed"><i style="width:${Math.round(b.food * 100)}%"></i></div>` : ''
export const member = (b: Beaver): string =>
  b.guest ? `<div class="card">${pic(beaverPic(b), 'big')}<div><h3>${b.name}</h3><p>On loan from ${esc(b.guest.from)}, ${b.guest.nights} more ${b.guest.nights === 1 ? 'night' : 'nights'}</p></div></div>` : `<button class="card tap" data-act="open:beaver:${b.id}">${pic(beaverPic(b), 'big')}<div><h3>${b.name}</h3><p>${role(b)}${isHungry(b) ? ', hungry' : ''}</p>${foodBar(b)}</div>${b.grown ? '<span class="more">Job</span>' : ''}</button>`

/** Progress towards the next rank in a trade. */
function progress(b: Beaver, trade: Trade): string {
  const done = practiceOf(b, trade)
  const rank = rankOf(done)
  const goal = BALANCE.skill.ranks[rank]
  const from = BALANCE.skill.ranks[rank - 1] ?? 0
  return `<div class="skill"><b>${JOB_WORDS[trade].name}</b><span>${RANKS[rank]}${rank ? `, +${Math.round(rankBoost(rank) * 100)}%` : ''}</span>
    <div class="bar"><i style="width:${goal ? ((done - from) / (goal - from)) * 100 : 100}%"></i></div><small>${goal ? `${done} / ${goal}` : `${done}`}</small></div>`
}

export function animal(b: Beaver): string {
  const words = SPECIES_WORDS[b.species]
  if (b.guest) return head(beaverPic(b), b.name, `${words.name}. ${RANKS[rankOf(practiceOf(b, 'guard'))]} guard, on loan from ${esc(b.guest.from)}.`) + `<p class="wish">Stands guard for ${b.guest.nights} more ${b.guest.nights === 1 ? 'night' : 'nights'}, then goes home.</p>`
  if (!b.grown) return head(beaverPic(b), b.name, role(b)) + '<p class="wish">Upgrade their home and this little one grows up.</p>'
  const skills = TRADES.filter((t) => practiceOf(b, t) > 0 || t === b.job)
  const jobs = JOBS.map((job) =>
    `<button class="tile" data-act="job:${b.id}:${job}" aria-pressed="${b.job === job}">${job !== 'helper' && TALENTS[b.species][job] ? `<i>+${Math.round((TALENTS[b.species][job]! - 1) * 100)}%</i>` : ''}${pic(beaverPic({ ...b, job }))}<b>${JOB_WORDS[job].name}</b><small>${JOB_WORDS[job].about}</small></button>`)
  return head(beaverPic(b), b.name, `${words.name}. ${words.talent}`) + (b.food < 1 ? `<div class="skill"><b>Food</b><span>${isHungry(b) ? 'Hungry, so slower' : 'Eats from the barn'}</span>${foodBar(b)}<small>${Math.round(b.food * 100)}%</small></div>` : '') + (skills.length ? skills.map((t) => progress(b, t)).join('') : '<p class="wish">Practice makes a specialist: at 100, 500, 2000 and 5000 goods they get faster for good.</p>') +
    `<div class="tiles two">${jobs.join('')}</div>`
}

/** Groups instead of a long list of animals: one guild per trade. */
export function village(realm: Realm, state: BaseState): string {
  const grown = state.beavers.filter((b) => b.grown)
  const guests = grown.filter((b) => b.guest)
  const helpers = grown.filter((b) => b.job === 'helper')
  const young = state.beavers.length - grown.length
  const guilds = TRADES.map((trade) => {
    const count = grown.filter((b) => b.job === trade && !b.guest).length
    return `<div class="card guild"><button class="who" data-act="open:guild:${trade}">${pic(`beaver-${trade}-2-1`, 'big')}<span><h3>${GUILD_WORDS[trade]}</h3><small>Guild level ${state.shared.guilds[trade]}</small></span></button>
      <div class="stepper"><button class="square" data-act="staff:${trade}:-1" aria-label="One less" ${count ? '' : 'aria-disabled="true"'}>${sign('minus')}</button><b>${count}</b><button class="square" data-act="staff:${trade}:1" aria-label="One more" ${helpers.length ? '' : 'aria-disabled="true"'}>${sign('plus')}</button></div></div>`
  })
  const friends = state.place === 'valley' && otterHere(state)
    ? `<button class="card tap" data-act="open:otter">${pic('otter', 'big')}<div><h3>Olive</h3><p>Fisher of the lake</p></div></button>`
    : state.place === 'snow' ? `<button class="card tap" data-act="open:walrus">${pic('walrus', 'big')}<div><h3>Wally</h3><p>Clam diver</p></div></button>` : ''
  return title(PLACE_WORDS[state.place].name, `${state.beavers.length} animals${young ? `, ${young} still young` : ''}. Every heart makes everybody work faster, until you beat the next chief in the valley.`) + gift(realm.places.valley, 'village') + hungry(state) + charmList(state) +
    `<button class="card tap" data-act="open:guild:helper">${pic('beaver-helper-1-1', 'big')}<div><h3>Helpers</h3><p>Do a bit of everything, until a guild needs them</p></div><span class="more">${helpers.length}</span></button>` + guilds.join('') + (guests.length ? `<h3 class="part">Friends on loan</h3>${guests.map(member).join('')}` : '') + friends
}

export function guild(state: BaseState, id: string): string {
  const trade = TRADES.find((t) => t === id)
  const people = state.beavers.filter((b) => (trade ? b.grown && b.job === trade : !b.grown || b.job === 'helper'))
  if (!trade) return head('beaver-helper-1-1', 'Helpers', 'They build, repair, gather and dig, whatever is needed most.') + people.map(member).join('')
  const level = state.shared.guilds[trade]
  const cost = guildCost(state, trade)
  const room = level < guildMost(state)
  const best = people.sort((a, b) => practiceOf(b, trade) - practiceOf(a, trade))
  const lesson = state.place !== 'valley' ? '<p class="wish">Guilds learn new things in the guild hall in the valley. It counts everywhere.</p>'
    : !hallLevel(state) ? '<p class="wish">Build a guild hall to teach the whole guild. You need dam level 2.</p>'
    : cost && !room ? '<p class="wish">Upgrade the guild hall to teach them more.</p>'
    : cost ? `<div class="card">${pic('guild1', 'big')}<div><h3>Level ${level + 1}</h3><p>Everybody in this guild works ${Math.round(BALANCE.guild.perLevel * 100)}% faster.</p><div class="chips">${price(state, cost)}</div></div>${button(`teach:${trade}`, 'Teach', canPay(state, cost))}</div>` : ''
  return head(`beaver-${trade}-3-1`, GUILD_WORDS[trade], JOB_WORDS[trade].about) + gauge(level, BALANCE.guild.most) + lesson +
    (best.map(member).join('') || '<p class="sub">Nobody yet. Use the plus in the village list to add a helper.</p>')
}

function hungry(state: BaseState): string {
  const count = state.beavers.filter(isHungry).length
  return count ? `<p class="wish">${count} ${count === 1 ? 'animal is' : 'animals are'} hungry and work slower. They eat fish, berries and clams from the barn.</p>` : ''
}

const charmList = (state: BaseState): string =>
  state.shared.charms.length
    ? `<div class="charms">${state.shared.charms.map((c) => `<span class="${CHARMS[c.id]!.rarity}">${pic(CHARM_WORDS[c.id]!.pic)}<b>${CHARM_WORDS[c.id]!.name}</b><small>${c.left === null ? 'forever' : `${c.left} ${c.left === 1 ? 'night' : 'nights'}`}</small></span>`).join('')}</div>`
    : ''

/** Three cards after a chief was beaten. One can be kept. */
export function charms(state: BaseState): string {
  const { offer } = state.shared
  if (!offer) return ''
  const one = (id: CharmId) => {
    const { rarity, nights } = CHARMS[id]!
    const { name, about, pic: picture } = CHARM_WORDS[id]!
    return `<button class="charm ${rarity}" data-act="charm:${id}"><i>${rarity}</i>${pic(picture)}<b>${name}</b><span>${about}</span><small>${nights === null ? 'Forever' : `For ${nights} nights won`}</small></button>`
  }
  return title('Choose a village charm', 'You beat the chief! Keep one of these cards. It works in every place.') + `<div class="cards">${offer.map(one).join('')}</div>`
}
