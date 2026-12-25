import { BALANCE } from '../sim/balance'
import { canPay, type BaseState } from '../sim/base'
import { DISHES, GOODS } from '../sim/goods'
import { PLACES } from '../sim/lands'
import { foundCost, foundLock, linkRate, tunnelCost, type Outpost, type Realm } from '../sim/realm'
import { lastStand, refugees } from '../sim/refuge'
import { button, gauge, head, price, title } from './bits'
import { pic } from './pics'
import { GOOD_NAMES, PLACE_WORDS } from './words'

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${`${Math.floor(seconds % 60)}`.padStart(2, '0')}`

/** All places, and what can be done there. */
export function world(realm: Realm): string {
  const { valley } = realm.places
  const cards = PLACES.map((id) => {
    const place = realm.places[id]
    const words = PLACE_WORDS[id]
    const here = realm.at === id
    const go = here ? '<span class="more">You are here</span>' : button(`go:${id}`, 'Go')
    if (id === 'valley') return `<div class="card">${pic(words.pic, 'big')}<div><h3>${words.name}</h3><p>${place!.raid ? 'Foxes in the valley!' : `${place!.beavers.length} animals. Your home can be damaged, but never lost.`}</p></div>${go}</div>`
    if (place) {
      const status = place.raid ? `<b class="alarm">${words.raiders} are attacking!</b>` : `${words.raiders} in ${clock(place.threat ?? 0)}`
      return `<div class="card">${pic(words.pic, 'big')}<div><h3>${words.name}</h3><p>${status}<br>${place.beavers.length} animals. Falls after ${place.hold} more lost ${place.hold === 1 ? 'night' : 'nights'}.</p></div>${go}
        <div class="wide">${here ? button('open:lessons', 'How does this outpost work?', true, 'plain') : ''}${button(`open:link:${id}`, place.link ? `${place.link.kind === 'road' ? 'Walled road' : 'Tunnel'}: choose goods` : 'Connect it to the valley', true, place.link ? 'plain' : 'go')}
        ${lastStand(place) || refugees(realm, id as Outpost).length ? button(`open:refuge:${id}`, lastStand(place) ? 'The last stand: who do we save?' : 'Bring everybody back', true, lastStand(place) ? 'danger' : 'go') : ''}</div></div>`
    }
    const lock = foundLock(realm, id)
    const note = lock === 'dam' ? `Needs dam level ${BALANCE.outpost.foundDamLevel} in the valley.` : lock === 'cave' ? 'Explore the cave first.' : ''
    return `<div class="card">${pic(words.pic, `big ${lock ? 'dim' : ''}`)}<div><h3>${words.name}</h3><p>${words.about}</p>${note ? `<p><b>${note}</b></p>` : `<div class="chips">${price(valley, foundCost(id))}</div>`}</div>
      <div class="wide">${button(`found:${id}`, 'Start an outpost', !lock && canPay(valley, foundCost(id)))}</div></div>`
  })
  return title('Your world', 'Outposts bring goods that the valley does not have, but raiders come by themselves, about once an hour of play. Lose three nights in a row and an outpost falls.') + cards.join('')
}

/** The connection between an outpost and the valley. */
export function link(realm: Realm, id: Outpost): string {
  const place = realm.places[id]
  if (!place) return ''
  const { valley } = realm.places
  const { link: way } = place
  const cost = tunnelCost(place)
  const level = way?.level ?? 0
  const tunnel = cost
    ? `<div class="card">${pic('portal-tunnel', 'big')}<div><h3>${level ? `Wider tunnel, level ${level + 1}` : 'Dig a tunnel'}</h3><p>Underground and safe. Carries ${BALANCE.outpost.tunnelRate[level]} goods per second.</p><div class="chips">${price(valley, cost)}</div></div>${button(`tunnel:${id}`, level ? 'Widen' : 'Dig', canPay(valley, cost))}</div>`
    : ''
  const road = id === 'snow' && way?.kind !== 'road'
    ? `<div class="card">${pic('portal-road', 'big')}<div><h3>Walled road</h3><p>Expensive walls above ground. Carries ${BALANCE.outpost.roadRate} more per second, closes one side to wolves, and guards and towers get ${BALANCE.outpost.roadDefence * 100}% stronger.</p><div class="chips">${price(valley, BALANCE.outpost.roadCost)}</div></div>${button('road', 'Build', canPay(valley, BALANCE.outpost.roadCost))}</div>`
    : ''
  return head(way ? `portal-${way.kind}` : PLACE_WORDS[id].pic, way ? (way.kind === 'road' ? 'Walled road' : 'Tunnel') : 'No connection yet', way ? `Between the valley and the ${PLACE_WORDS[id].name.toLowerCase()}. ${linkRate(place)} goods per second.` : 'Everything you find there stays there, until you connect it.') +
    (way ? gauge(way.level, BALANCE.outpost.tunnelCosts.length) + flows(valley, place) : '') + tunnel + road
}

function flows(valley: BaseState, place: BaseState): string {
  const label = { home: 'To the valley', out: 'To the outpost' }
  const tiles = GOODS.filter((g) => !(DISHES as readonly string[]).includes(g)).map((g) => {
    const way = place.flow[g]
    return `<button class="tile small ${way ?? ''}" data-act="flow:${place.place}:${g}" aria-label="${GOOD_NAMES[g]}: ${way ? label[way] : 'stays'}">${pic(g)}<b>${way ? label[way] : 'Stays'}</b><small>here ${place.stock[g]}, home ${valley.stock[g]}</small></button>`
  })
  return `<h3 class="part">Tap to choose what travels</h3><div class="tiles">${tiles.join('')}</div>`
}

export function fallen(realm: Realm): string {
  const words = PLACE_WORDS[realm.fallen ?? 'cave']
  return head(words.raider, `The ${words.name.toLowerCase()} has fallen`, `${words.raiders} won three nights in a row. Everybody who was still there is lost, and what was built there is gone. Whoever you brought to safety now lives in the valley.`) +
    '<p class="wish">The valley stands. Come back stronger: bring guards, watchtowers and walls before you settle there again.</p>' +
    `<div class="row">${button('mourn', 'We will be back')}</div>`
}
