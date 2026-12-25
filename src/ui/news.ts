import type { BaseState } from '../sim/base'
import { hasMarket } from '../sim/market'
import { hasSeasons } from '../sim/season'
import { readUpTo } from '../storage'
import { mustEat } from '../sim/hunger'
import { button, head } from './bits'
import { byTouch } from './guide'

interface Page {
  pic: string
  name: string
  text: string
  /** Number of the update that brought it. */
  since?: number
  /** What this means for the village right now. */
  now?: string | undefined
}

/** What changed since players last looked. Raise `NEWS` in storage.ts when these pages are replaced. */
const pages = (state: BaseState): Page[] => [
  { since: 2, pic: 'boat', name: 'A trading boat!', text: 'Traders now visit the lake. They ask for goods and pay with iron, gold and crystal. Every five orders you choose a charm. Tap the boat or press Trade.', now: hasMarket(state) ? 'The first boat is on its way to you.' : 'It comes at dam level 2.' },
  { since: 2, pic: 'berries1', name: 'Seasons', text: 'Spring, summer, autumn and winter each take a quarter of an hour of play. Autumn gives a big harvest. In winter farms grow at half speed and everybody eats more, so fill your barns.', now: hasSeasons(state) ? undefined : 'The year starts at dam level 2.' },
  { since: 2, pic: 'tower2', name: 'New defences', text: 'Tap a watchtower to see a circle: that is how far it throws. There is also a beehive that slows raiders down (dam level 3), a catapult (5) and a signal fire (7). The dam shows what the next level brings.' },
  { since: 2, pic: 'fish', name: 'Slower, and more to think about', text: 'Olive and the berry gardens work slower now, and your animals eat more, so barns overflow less. Bigger lodges now ask for fish and berries too. The first building of a kind is cheap, and every next one costs more. What you already built stays.' },
  { since: 2, pic: 'splitter', name: 'Split your canals', text: 'Dig a new canal out of a running one and a splitter appears. Tap it: goods take turns, or one kind goes to the side. With docks and splitters one canal can feed many machines.' },
  { since: 2, pic: 'lighthouse5', name: 'Build a lighthouse together', text: 'Everybody in your colony can give goods for one big lighthouse. Every finished floor makes all members work faster. Look under Colony.' },
  { since: 2, pic: 'raider-valley-0', name: 'Raid your friends, for fun', text: 'Your guards dress up as raiders and visit a friend. Win stars and a few goods; if your friend holds out, they win a prize. It only works when you both switch it on under Colony.' },
  { pic: 'barn3', name: 'All goods', text: 'Press “All goods” at the top to see everything you have, and how much comes in and goes out every minute.' },
  {
    pic: 'workshop1', name: 'Production lines', text: 'Planks become crates, iron and logs become tools, and together they become wheels. A loading dock ships goods out of the barn to your machines. Higher dam levels ask for all of these.',
    now: state.damLevel >= 4 ? 'You can build a workshop and a loading dock right now.' : 'It starts at dam level 4 with the workshop.',
  },
  {
    pic: 'berry', name: 'Animals get hungry', text: 'They eat fish, berries and clams from the barn. Without food they work slower, but nobody ever starves. Berry gardens and Olive’s fish keep everybody going.',
    now: mustEat(state) ? 'This starts now in your valley. Everybody is well fed for the first minutes.' : 'It starts at dam level 3.',
  },
  { pic: 'raider-ram-0', name: 'New raiders', text: 'Boars break farms and sawmills, badgers break watchtowers and rams knock down walls. What they break stops working until you pay for the repair. The Night button shows who is coming, and from which side.' },
  {
    pic: 'crystalwall', name: 'Stronger walls', text: 'Tap a wall to upgrade it, one piece or the whole line: stone, iron, and then crystal. Broken walls can be put back with one button.',
  },
  {
    pic: 'beaver-guard-1-1', name: 'Keep watch by day', text: 'A few thieves also come in broad daylight, without warning, while everybody works. Keep some guards or watchtowers ready on every side.',
    now: state.damLevel >= 5 ? 'They know your valley already!' : 'It starts at dam level 5.',
  },
  { pic: 'pie', name: 'A feast is a real feast', text: 'Every heart now asks for more dishes: 1, 2, 3, 5 and then 8. In the kitchen, “Keep cooking this” goes on by itself as long as there are goods. After you beat a chief all hearts are empty again.' },
  { pic: 'build', name: 'Easier building', text: byTouch() ? 'Buildings can turn: use the round arrow while placing, or Turn on the building itself.' : 'Buildings can turn: press R while placing. A new building follows the mouse, a click puts it down, and with Shift you place several. Every button shows its own key.' },
]

export function news(at: number, state: BaseState): string {
  // Whoever missed an earlier update gets that explanation too.
  const all = pages(state).filter((p) => (p.since ?? 1) > readUpTo())
  const page = all[at] ?? all[0]!
  const last = at >= all.length - 1
  return head(page.pic, page.name, page.text) + (page.now ? `<p class="wish">${page.now}</p>` : '') +
    `<div class="dots" role="img" aria-label="Page ${at + 1} of ${all.length}">${all.map((_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('')}</div>` +
    `<div class="row">${at ? button(`open:news:${at - 1}`, 'Back', true, 'plain') : button('close', 'Skip', true, 'plain')}${last ? button('open:lessons', 'See my next steps') : button(`open:news:${at + 1}`, 'Next')}</div>`
}
