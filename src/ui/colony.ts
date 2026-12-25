import { BALANCE } from '../sim/balance'
import { canPay } from '../sim/base'
import type { Side, Style } from '../sim/friendly'
import type { Amounts, Good } from '../sim/goods'
import { SENDABLE, parcelMost, volunteer, whereNeeded, type Parcel } from '../sim/parcels'
import type { Realm } from '../sim/realm'
import { rankOf } from '../sim/village'
import type { Member } from '../online/api'
import type { OnlineState } from '../online/Online'
import { button, card, esc, field, head, price, title } from './bits'
import { beaverPic, pic } from './pics'
import { sign } from './pics'
import { GOOD_NAMES, PLACE_WORDS, RANKS, SPECIES_WORDS } from './words'

/** Everything about other players that the interface needs. */
export interface Social {
  online: OnlineState
  /** Our own places, also while visiting. */
  home: Realm
  /** Set while looking around in somebody else's village. */
  visiting: { id: string; name: string; raid?: number; result?: { stars: number; loot: Amounts } } | null
  /** Short news, such as "Copied". */
  note: string
  /** How the next raid on a friend goes. */
  plan: { side: Side; style: Style }
}

const trouble = ({ online, note }: Social): string =>
  online.error ? `<p class="wish note bad" role="alert">${online.error}</p>` : note ? `<p class="wish note" role="status">${note}</p>` : ''
const go = (social: Social, action: string, label: string, kind = 'go'): string => button(action, social.online.busy ? 'One moment…' : label, !social.online.busy, kind)

export function colony(social: Social): string {
  const { online } = social
  if (!online.name) {
    return head('lodge3', online.invite ? 'You are invited!' : 'Play together', online.invite ? 'Choose a name and you join the colony right away.' : 'Start a colony with friends. Visit each other, send goods and lend a guard.') +
      field('name', 'Your name', 'nickname', 16) + trouble(social) +
      `<div class="row">${go(social, 'net:enter', online.invite ? 'Join the colony' : 'Continue')}</div><div class="row">${button('open:login', 'I already have a village', true, 'plain')}</div>`
  }
  const waiting = online.parcels.length ? `<button class="card tap" data-act="open:parcels">${pic('barn1', 'big')}<div><h3>${online.parcels.length === 1 ? 'A parcel arrived!' : `${online.parcels.length} parcels arrived!`}</h3><p>Friends sent you something</p></div><span class="more">Open</span></button>` : ''
  const account = `<div class="row">${button('open:account', online.email ? 'Account' : 'Keep my village safe', true, 'plain')}</div>`
  if (!online.colony) {
    return title(`Hi ${esc(online.name)}!`, 'A colony is a group of up to 20 friends.') + trouble(social) + waiting +
      `<div class="card form"><div><h3>Join with a code</h3>${field('code', 'Colony code', 'off', 12, online.invite)}</div>${go(social, 'net:join', 'Join')}</div>
      <div class="card form"><div><h3>Or start your own</h3>${field('colony', 'Name of the colony', 'off', 20)}</div>${go(social, 'net:found', 'Start')}</div>` + account
  }
  const { name, code, members } = online.colony
  const others = members.filter((m) => !m.me)
  return title(esc(name), `${members.length} ${members.length === 1 ? 'member' : 'members'}. Code <b class="code">${esc(code)}</b>`) + trouble(social) + waiting +
    `<div class="row">${button('net:share', 'Invite somebody')}</div>` +
    (online.invite && online.invite !== code ? `<p class="wish">You have an invitation for another colony. Leave this one first if you want to switch.</p>` : '') +
    together(social) +
    (others.map((m) => member(m, social)).join('') || '<p class="sub">Nobody else yet. Send a friend the invitation.</p>') +
    account + `<div class="row">${button('open:leave', 'Leave the colony', true, 'plain')}</div>`
}

/** The lighthouse, and whether we join in with raids. */
function together({ online }: Social): string {
  const { more } = online
  if (!more?.project) return ''
  const { stage, needs, given } = more.project
  const wanted = Object.values(needs ?? {}).reduce((a, b) => a + b, 0)
  const got = Object.values(given).reduce((a, b) => a + b, 0)
  const light = `<button class="card tap" data-act="open:project">${pic(`lighthouse${stage}`, 'big')}<div><h3>Colony lighthouse</h3><p>${needs ? `Floor ${stage + 1} is ${Math.floor((got / wanted) * 100)}% ready. Build it together!` : 'Finished! Everybody works faster.'}</p></div><span class="more">Open</span></button>`
  return light + `<div class="card">${pic('raider-valley-0', 'big')}<div><h3>Friendly raids ${more.open ? 'are on' : 'are off'}</h3><p>${more.open ? 'Friends who also switched this on can raid you, and you them. Only a few goods change hands.' : 'Raid each other for fun. Nobody can raid you while this is off.'}</p></div>${button(`net:open:${more.open ? 0 : 1}`, more.open ? 'Switch off' : 'Switch on', !online.busy, more.open ? 'plain' : 'go')}</div>`
}

const ago = (seen: number | null): string => {
  if (!seen) return 'No village yet'
  const minutes = Math.floor((Date.now() - seen) / 60_000)
  if (minutes < 3) return 'Playing now'
  if (minutes < 60) return `${minutes} minutes ago`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours} ${hours === 1 ? 'hour' : 'hours'} ago` : `${Math.floor(hours / 24)} ${hours < 48 ? 'day' : 'days'} ago`
}

function member(m: Member, social: Social): string {
  const about = m.dam ? `Dam level ${m.dam}, ${m.animals} animals, ${m.nights} nights won. ${ago(m.seen)}.` : 'Still settling in.'
  const alarm = m.alarm ? `<p class="alarm">Their ${PLACE_WORDS[m.alarm].name.toLowerCase()} is in danger! Send a guard.</p>` : ''
  const rival = social.online.more?.members.find((r) => r.id === m.id)
  const raid = social.online.more?.open && rival?.open ? button(`open:attack:${m.id}`, rival.ready ? 'Raid' : 'Raided', rival.ready && Boolean(m.dam), 'plain') : ''
  const won = rival?.stars ? `<p class="won">${sign('star')} ${rival.stars} ${rival.stars === 1 ? 'star' : 'stars'}</p>` : ''
  return `<div class="card">${pic(`lodge${Math.min(6, 1 + (m.dam ?? 0))}`, 'big')}<div><h3>${esc(m.name)}</h3><p>${about}</p>${won}${alarm}</div>
    <div class="wide two ${raid ? 'three' : ''}">${button(`net:visit:${m.id}`, 'Visit', Boolean(m.dam) && !social.online.busy, 'plain')}${button(`open:send:${m.id}`, 'Send')}${raid}</div></div>`
}

/** Pack a parcel for somebody. Goods come out of the barn in the valley. */
export function send(social: Social, id: string): string {
  const to = social.online.colony?.members.find((m) => m.id === id)
  if (!to) return ''
  const { home } = social
  const { valley } = home.places
  const tiles = SENDABLE.filter((g) => valley.stock[g] > 0).map((g: Good) => {
    const count = Math.min(parcelMost(g), valley.stock[g])
    return `<button class="tile small" data-act="net:goods:${id}:${g}" ${social.online.busy ? 'aria-disabled="true"' : ''}>${pic(g)}<b>${count} ${GOOD_NAMES[g].toLowerCase()}</b><small>of ${valley.stock[g]}</small></button>`
  })
  const guard = volunteer(home)
  const cost = BALANCE.parcel.guardCost
  const help = guard
    ? `<div class="card">${pic(beaverPic({ ...guard, tier: guard.tier as 1 | 2 | 3, job: 'guard', grown: true }), 'big')}<div><h3>A guard for ${BALANCE.parcel.guardNights} nights</h3><p>${esc(guard.name)} trains a volunteer as strong as ${esc(guard.name)}.</p><div class="chips">${price(valley, cost)}</div></div>${button(`net:guard:${id}`, 'Send', canPay(valley, cost) && !social.online.busy)}</div>`
    : card('beaver-guard-1-1', 'Lend a guard', 'First give one of your own animals the guard job.')
  return title(`For ${esc(to.name)}`, 'Tap to send a parcel: five a day, and two guards.') + trouble(social) + help + `<h3 class="part">Goods from the valley</h3><div class="tiles">${tiles.join('')}</div>` +
    `<div class="row">${social.visiting ? button('close', 'Done', true, 'plain') : button('open:colony', 'Back', true, 'plain')}</div>`
}

export function parcels({ online, home }: Social): string {
  const where = PLACE_WORDS[whereNeeded(home).place].name.toLowerCase()
  const one = ({ from, good, amount, guard }: Parcel) => good
    ? card(good, `${amount} ${GOOD_NAMES[good].toLowerCase()}`, `From ${esc(from)}`)
    : card(beaverPic({ ...guard!, tier: guard!.tier as 1 | 2 | 3, job: 'guard', grown: true }), `${esc(guard!.name)}, a ${SPECIES_WORDS[guard!.species].name.toLowerCase()}`, `${RANKS[rankOf(guard!.practice)]} guard from ${esc(from)}. Will help in the ${where}.`)
  if (!online.parcels.length) return title('All unpacked') + `<div class="row">${button('close', 'Good')}</div>`
  return title('Parcels from friends', `Goods go to the barn in the valley. A place has beds for ${BALANCE.parcel.guests} visiting guards.`) + online.parcels.map(one).join('') +
    `<div class="row">${button('net:unpack', 'Unpack')}</div>`
}

export function account(social: Social): string {
  const { online } = social
  const safe = online.email
    ? `<p class="sub">You can open this village on another phone with <b>${esc(online.email)}</b>.</p>`
    : '<p class="sub">Right now only this device can open your village. Add an email and password to open it anywhere. We send no mail, so write the password down.</p>' +
      field('email', 'Email', 'email', 80) + field('password', 'Password', 'new-password', 72) + `<div class="row">${go(social, 'net:protect', 'Save')}</div>`
  return title(esc(online.name ?? 'Account')) + trouble(social) + safe +
    `<div class="row">${button('open:colony', 'Back', true, 'plain')}${button('open:forget', 'Delete my account', true, 'danger')}</div>`
}

export const login = (social: Social): string =>
  title('Open my village', 'This replaces the village on this device with your online village.') + field('email', 'Email', 'email', 80) + field('password', 'Password', 'current-password', 72) + trouble(social) +
  `<div class="row">${button('open:colony', 'Back', true, 'plain')}${go(social, 'net:login', 'Open')}</div>`

export const leave = (social: Social): string =>
  title('Leave the colony?', 'You can come back with the code. Your village stays yours.') + trouble(social) + `<div class="row">${button('open:colony', 'Stay')}${go(social, 'net:leave', 'Leave', 'danger')}</div>`

export const forget = (social: Social): string =>
  title('Delete your account?', 'This erases your name, your online village and your place in the colony. The village on this device stays.') + trouble(social) +
  `<div class="row">${button('open:account', 'Keep it')}${go(social, 'net:forget', 'Delete', 'danger')}</div>`
