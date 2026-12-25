import { BALANCE } from '../sim/balance'
import { button, card, head, title } from './bits'

/** Mouse and keyboard, or fingers? */
export const byTouch = (): boolean => matchMedia('(pointer: coarse)').matches
export const lookAround = (): string => (byTouch() ? 'Drag with one finger to look around, and pinch to zoom.' : 'Drag with the mouse to look around and scroll to zoom. The arrow keys and W, A, S, D work too, and every button shows its own key.')

interface Page {
  pic: string
  name: string
  text: string
}
const pages = (): Page[] => [
  { pic: 'beaver-helper-1-1', name: 'Welcome to the valley!', text: 'I’m your first beaver. Together we turn this quiet valley into a big village. I work by myself: you decide what we build and where.' },
  { pic: 'sawmill1', name: 'Look, tap, build', text: `${lookAround()} Tap a building or an animal to see what it can do. New buildings are under Build.` },
  { pic: 'dig', name: 'Canals do the carrying', text: 'A nursery grows logs, a sawmill cuts them into planks. Dig canals between them and to the barn, and the goods float there by themselves.' },
  { pic: 'tower1', name: 'Prepare for the foxes', text: 'Foxes come at night for the goods in your barn. A watchtower chases them off, and walls and fences slow them down. You choose when night falls, so build your defence first.' },
  { pic: 'beaver-guard-1-1', name: 'I’ll show you the way', text: 'Follow my advice at the top of the screen. The button you need lights up. Nothing can go wrong: your valley is never lost, and everything can be moved.' },
]

/** A short introduction for a new village. */
export function intro(at: number, started: boolean): string {
  const all = pages()
  const page = all[at] ?? all[0]!
  const last = at >= all.length - 1
  return head(page.pic, page.name, page.text) + `<div class="dots" role="img" aria-label="Page ${at + 1} of ${all.length}">${all.map((_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('')}</div>` +
    `<div class="row">${last ? '' : button('close', 'Skip', true, 'plain')}${last ? started ? button('open:lessons', 'See my steps') : button('close', 'Let’s build!') : button(`open:intro:${at + 1}`, 'Next')}</div>`
}

/** Always there to read back, from the menu. */
export function help(): string {
  const topics: [string, string, string][] = [
    ['dig', 'Moving around', lookAround()],
    ['nursery1', 'Goods', 'A canal starts where you start dragging and flows to where you let go. Nursery to sawmill to barn is the first chain. Machines need green, watered land near the dam.'],
    ['build', 'Placing', byTouch() ? 'Drag a new building to its place. The round arrow turns it. Tap a building later to move or turn it for free.' : 'A new building follows the mouse. Click to put it down, press R to turn it, and hold Shift to place several. Moving and turning is always free.'],
    ['barn2', 'All goods', 'Press the bar at the top for a list of everything you have, with what comes in and goes out every minute.'],
    ['beaver-lumberjack-1-1', 'Jobs', 'Helpers do a bit of everything. Under Village you put animals in a guild, where they work faster and get better with practice.'],
    ['lodge2', 'Growing', 'Upgrade a lodge and the family gets bigger. Upgrade the barn to store more.'],
    ['workshop1', 'Production lines', 'From dam level 4 you make crates, later tools and wheels. A loading dock ships goods from the barn to a machine. A smithy and a wheelwright need two goods at once.'],
    ['splitter', 'Splitters', 'Dig a new canal out of a running one to split it. Tap the splitter: goods take turns, or one kind goes to the side.'],
    ['boat', 'Trade', 'From dam level 2 a boat brings orders. Traders pay with ore, and every five orders you choose a charm. Orders never run out of time.'],
    ['berries1', 'Seasons', 'From dam level 2 the year turns, a quarter of an hour of play per season. Autumn is harvest time. In winter farms are slow and everybody eats more.'],
    ['berry', 'Food', 'From dam level 3 animals eat fish, berries and clams from the barn. Hungry animals work slower, but nobody ever starves.'],
    ['dam', 'The dam', 'A higher dam waters more land and allows more buildings. Level 2 also brings a visitor and the way to the cave.'],
    ['tower1', 'Nights', 'In the valley you choose when night falls. Watchtowers and guards chase the foxes off, walls slow them down. Click or tap a wall to make it stronger. From dam level 5 a few thieves also come by daylight, so keep somebody on watch. Every fifth night won gives a charm.'],
    ['tower2', 'How far defences reach', 'Tap a watchtower, or place one, to see its circle. Outside it, it does nothing. Beehives slow raiders down, catapults reach far, and a signal fire makes towers in its circle stronger.'],
    ['portal-tunnel', 'Outposts', `The cave and the snow have better goods, but raiders come by themselves once an hour of play. Lose ${BALANCE.outpost.hold} nights in a row and the outpost is gone. Connect it with a tunnel to share goods.`],
    ['lodge3', 'Colony', 'Play with friends: visit them, send goods and lend each other guards. Build the lighthouse together, and raid each other for fun if you both switch that on.'],
  ]
  return title('How to play', 'The game goes on while you read, and your village earns goods while you are away.') + topics.map(([pic, name, text]) => card(pic, name, text)).join('') +
    `<div class="row">${button('close', 'Back to the village')}</div>`
}

export const menu = (valley: boolean): string =>
  title('Menu') + `<div class="row">${button('open:help', 'How to play')}${button('open:news:0', 'What is new', true, 'plain')}</div><div class="row">${valley ? button('open:intro:0', 'Restart the tutorial') : button('open:lessons', 'Tutorial for this outpost')}</div><div class="row">${button('open:restart', 'Start a new game', true, 'plain')}</div>`
