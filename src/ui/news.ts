import type { BaseState } from '../sim/base'
import { mustEat } from '../sim/hunger'
import { button, head } from './bits'
import { byTouch } from './guide'

interface Page {
  pic: string
  name: string
  text: string
  /** What this means for the village right now. */
  now?: string
}

/** What changed since players last looked. Raise `NEWS` in storage.ts when these pages are replaced. */
const pages = (state: BaseState): Page[] => [
  { pic: 'barn3', name: 'New in the valley!', text: 'A big update. Your village is just as you left it. Press “All goods” at the top to see everything you have, and how much comes in and goes out every minute.' },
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
  const all = pages(state)
  const page = all[at] ?? all[0]!
  const last = at >= all.length - 1
  return head(page.pic, page.name, page.text) + (page.now ? `<p class="wish">${page.now}</p>` : '') +
    `<div class="dots" role="img" aria-label="Page ${at + 1} of ${all.length}">${all.map((_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('')}</div>` +
    `<div class="row">${at ? button(`open:news:${at - 1}`, 'Back', true, 'plain') : button('close', 'Skip', true, 'plain')}${last ? button('open:lessons', 'See my next steps') : button(`open:news:${at + 1}`, 'Next')}</div>`
}
