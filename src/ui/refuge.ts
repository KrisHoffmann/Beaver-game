import { BALANCE } from '../sim/balance'
import type { Outpost, Realm } from '../sim/realm'
import { canEvacuate, lastStand, refugees } from '../sim/refuge'
import { button, esc, head } from './bits'
import { best } from './guilds'
import { beaverPic, pic } from './pics'
import { PLACE_WORDS } from './words'

/** One night from losing an outpost: who gets out, and who stays to fight? */
export function refuge(realm: Realm, id: Outpost, inColony: boolean): string {
  const place = realm.places[id]
  if (!place) return ''
  const words = PLACE_WORDS[id]
  const out = refugees(realm, id)
  const left = BALANCE.outpost.evacuees - out.length
  const danger = lastStand(place)
  const row = (who: (typeof out)[number], extra: string) => `<div class="card">${pic(beaverPic(who), 'big')}<div><h3>${esc(who.name)}</h3><p>${best(who)}</p></div>${extra}</div>`
  const skill = (b: (typeof out)[number]) => Math.max(0, ...Object.values(b.practice))
  const stay = place.beavers.filter((b) => b.grown && !b.guest).sort((a, b) => skill(b) - skill(a))
  return head(words.raider, danger ? 'The last stand' : words.name, danger
    ? `One more lost night and the ${words.name.toLowerCase()} falls, with everybody in it. Bring up to ${BALANCE.outpost.evacuees} animals to safety, or keep them here to fight.`
    : 'The worst is over. Everybody can go back.') +
    (danger && inColony ? '<p class="wish">Your colony can see that you are in danger and can send guards.</p>' : '') +
    (out.length ? `<h3 class="part">Safe in the valley</h3>${out.map((b) => row(b, '')).join('')}<div class="row">${button(`comeback:${id}`, 'Bring them back', !place.raid, 'plain')}</div>` : '') +
    (danger ? `<h3 class="part">${left ? `Still here. Room for ${left} more in the valley` : 'Still here'}</h3>` + stay.map((b) => row(b, button(`evacuate:${id}:${b.id}`, 'To safety', canEvacuate(realm, id, b.id)))).join('') : '')
}
