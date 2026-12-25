import { sfx } from '../sfx'
import type { BaseState } from '../sim/base'
import { BUILDINGS } from '../sim/catalog'
import { GOODS } from '../sim/goods'
import { DAM_LEFT, DAM_RIGHT, DAM_ROW } from '../sim/map'
import { seasonOf } from '../sim/season'
import { all, type Realm } from '../sim/realm'
import type { Labels } from '../ui/Labels'
import { GOOD_NAMES } from '../ui/words'
import type { World } from '../world/World'

const CONFETTI = [0xd9583f, 0xffd75e, 0x5cb4cc, 0x86a548]

/** Sounds and sparkles for things that happened by themselves. */
export function react(before: BaseState, now: BaseState, world: World, labels: Labels, time: number): void {
  const barn = now.buildings.find((b) => b.kind === 'barn')
  for (const good of GOODS) {
    const more = now.stock[good] - before.stock[good]
    if (!barn || more <= 0) continue
    labels.float(good, more, { x: barn.x + 0.5 + Math.random(), y: 2, z: barn.y + 1 })
  }
  if (now.market.orders.length > before.market.orders.length) sfx.splash()
  if (seasonOf(now) !== seasonOf(before)) sfx.good()
  if (now.raid?.day && !before.raid) sfx.howl()
  if (before.raid?.day && !now.raid) sfx.good()
  if (now.leaks.length > before.leaks.length) sfx.splash()
  if (now.leaks.length < before.leaks.length) sfx.good()
  if (now.kitchen.ready && !before.kitchen.ready) sfx.great()
  for (const b of now.buildings) {
    const old = before.buildings.find((o) => o.id === b.id)
    if (!old || old.level === b.level) continue
    const middle = BUILDINGS[b.kind].size / 2
    world.particles.burst(b.x + middle, 1.6, b.y + middle, CONFETTI, 40, 3.4, 0.12)
    world.animals.cheer('all', time)
    sfx.great()
  }
}

export function damParty({ rig, particles, animals }: World, time: number): void {
  sfx.great()
  rig.goTo((DAM_LEFT + DAM_RIGHT) / 2 + 0.5, DAM_ROW + 3)
  rig.shake()
  for (let x = DAM_LEFT + 1; x <= DAM_RIGHT; x += 3) particles.burst(x, 2, DAM_ROW + 1, CONFETTI, 14, 3.4, 0.13)
  animals.cheer('all', time)
}

export const smallParty = ({ particles }: World, x: number, z: number): void => particles.burst(x, 2.2, z, CONFETTI, 16, 2)

/** What the animals brought in while nobody was watching. */
export function harvest(before: Realm, now: Realm): string {
  const total = (realm: Realm, good: (typeof GOODS)[number]) => all(realm).reduce((sum, p) => sum + p.stock[good], 0)
  const more = GOODS.map((g) => [total(now, g) - total(before, g), GOOD_NAMES[g].toLowerCase()] as const).filter(([n]) => n > 0).map(([n, name]) => `${n} ${name}`)
  const text = more.length > 1 ? `${more.slice(0, -1).join(', ')} and ${more[more.length - 1]!}` : more[0]
  return text ? `While you were away, your animals and canals brought in ${text}.` : 'Everything is just as you left it.'
}
