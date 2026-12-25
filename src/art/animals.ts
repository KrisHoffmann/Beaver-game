import { LINE, ellipse, gradient, ink, move, path, rect, type Art } from './svg'

// Characters are cut into parts on the same 100x100 canvas, so the game can move each part around its joint.
const part = (body: string): Art => ({ w: 100, h: 104, body })

const eye = (x: number, y: number) =>
  ellipse(x, y, 4.6, 5.6, '#2c1a12') + ellipse(x + 1.5, y - 2, 1.8, 2, '#fff') + ellipse(x - 1.4, y + 2.4, 1, 1, '#fff', 'opacity=".7"')
const closedEye = (x: number, y: number) => path(`M${x - 5} ${y + 1} q5 -5.5 10 0`, 'none', ink(2.6))
const cheeks = (y: number, dx: number) =>
  ellipse(50 - dx, y, 5, 3.4, '#f58f7c', 'opacity=".6"') + ellipse(50 + dx, y, 5, 3.4, '#f58f7c', 'opacity=".6"')

const beaverTail =
  gradient('bt', '#7d5a41', '#4d3324') +
  path('M37 82 C28 70 8 66 3 77 C-1 88 16 97 36 90 Z', 'url(#bt)', ink()) +
  path('M9 73 L23 91 M17 71 L31 90 M5 84 L22 70 M13 91 L31 75', 'none', 'stroke="#38241a" stroke-width="1.3" opacity=".6"')

const beaverBody =
  gradient('bb', '#b9773f', '#8a5328') +
  ellipse(38, 97, 11, 5.5, '#6a4226', ink()) +
  ellipse(62, 97, 11, 5.5, '#6a4226', ink()) +
  path('M50 45 C70 45 78 64 78 78 C78 91 66 97 50 97 C34 97 22 91 22 78 C22 64 30 45 50 45Z', 'url(#bb)', ink()) +
  path('M50 58 C61 58 66 69 66 79 C66 89 59 93 50 93 C41 93 34 89 34 79 C34 69 39 58 50 58Z', '#f0cd9c') +
  path('M27 65 C24 74 27 82 34 82 C38 82 38 77 35 74', '#a0652f', ink(2.2)) +
  // Teal scarf
  path('M27 57 C38 66 62 66 73 57 L74 64 C62 73 38 73 26 64Z', '#1fa59a', ink(2.2)) +
  path('M35 66 L31 82 L40 80 L43 68Z', '#178a81', ink(2.2)) +
  path('M33 76 L41 74', 'none', 'stroke="#8be0d6" stroke-width="2"')

const beaverHead =
  gradient('bh', '#cf8c4f', '#a5662f') +
  gradient('bhat', '#ffd95c', '#f0a51f') +
  ellipse(24, 24, 8, 8, '#8a5328', ink()) + ellipse(76, 24, 8, 8, '#8a5328', ink()) +
  ellipse(24, 25, 4, 4, '#e8a98a') + ellipse(76, 25, 4, 4, '#e8a98a') +
  path('M50 11 C71 11 83 25 83 40 C83 54 68 61 50 61 C32 61 17 54 17 40 C17 25 29 11 50 11Z', 'url(#bh)', ink()) +
  ellipse(50, 48, 20, 11.5, '#f5d9b0') +
  rect(44.5, 52, 11, 10.5, 2.5, '#fffdf5', ink(1.8)) + path('M50 53 V61', 'none', 'stroke="#c9b9a0" stroke-width="1.2"') +
  path('M37 50 C41 55.5 48 55 50 50 C52 55 59 55.5 63 50', 'none', ink(2.2)) +
  path('M43 40 C43 36 57 36 57 40 C57 45 52 48 50 48 C48 48 43 45 43 40Z', '#3a2218') + ellipse(47, 40, 2.6, 1.4, '#a98672') +
  cheeks(46, 26) +
  // Hard hat
  path('M26 21 C26 1 74 1 74 21Z', 'url(#bhat)', ink()) +
  path('M43 6 C43 2 57 2 57 6 L58 21 H42Z', '#ffe583', ink(1.8)) +
  path('M33 17 C34 11 37 8 40 7', 'none', 'stroke="#fff3bd" stroke-width="2.6" stroke-linecap="round"') +
  rect(20, 18, 60, 6.5, 3.2, '#e8981a', ink())

const beaverArm =
  path('M70 66 C78 64 88 64 90 69 C91 74 84 77 73 77Z', '#a0652f', ink(2.2)) +
  path('M87 74 L87 44', 'none', 'stroke="#4b2f1f" stroke-width="6.6" stroke-linecap="round"') +
  path('M87 74 L87 44', 'none', 'stroke="#c98b4a" stroke-width="3" stroke-linecap="round"') +
  gradient('bham', '#e3ebef', '#8b9aa5') + rect(76, 35, 22, 13, 3.5, 'url(#bham)', ink(2.2))
const beaverRestingArm = path('M73 64 C76 73 73 82 66 82 C62 82 62 77 65 74', '#a0652f', ink(2.2))

const otterHead =
  gradient('oh', '#92674a', '#6e4a35') +
  ellipse(21, 30, 7, 6.5, '#6e4a35', ink()) + ellipse(79, 30, 7, 6.5, '#6e4a35', ink()) +
  ellipse(21, 31, 3.3, 3, '#dba68d') + ellipse(79, 31, 3.3, 3, '#dba68d') +
  path('M50 12 C72 12 84 25 84 39 C84 54 69 61 50 61 C31 61 16 54 16 39 C16 25 28 12 50 12Z', 'url(#oh)', ink()) +
  path('M50 34 C62 31 77 38 77 47 C77 56 65 60 50 60 C35 60 23 56 23 47 C23 38 38 31 50 34Z', '#f7e4c8') +
  path('M42 40 C42 36.5 58 36.5 58 40 C58 45 53 47 50 47 C47 47 42 45 42 40Z', '#33211a') + ellipse(47, 40, 2.6, 1.3, '#9c8478') +
  path('M50 47 V50 M40 50 C43 55.5 49 55 50 50 C51 55 57 55.5 60 50', 'none', ink(2.2)) +
  path('M33 47 L20 45 M33 51 L21 53 M67 47 L80 45 M67 51 L79 53', 'none', 'stroke="#8a6a55" stroke-width="1.4" stroke-linecap="round"') +
  cheeks(48, 26)
const fish = move(0, 0,
  gradient('of', '#ffb25e', '#f07a32') +
  path('M4 10 C10 0 26 0 33 9 L42 3 L41 18 L33 12 C26 20 10 20 4 10Z', 'url(#of)', ink(2)) +
  ellipse(11, 8.5, 2, 2, '#2c1a12') + path('M18 5 C21 8 21 12 18 15', 'none', 'stroke="#fff" stroke-width="1.6" opacity=".7"'))
const otterBody =
  gradient('ob', '#86604a', '#65432f') +
  path('M70 92 C88 98 98 88 97 76 C90 84 80 80 72 82Z', '#65432f', ink()) +
  ellipse(38, 97, 11, 5.5, '#5a3b2a', ink()) + ellipse(62, 97, 11, 5.5, '#5a3b2a', ink()) +
  path('M50 45 C68 45 74 66 74 79 C74 91 64 97 50 97 C36 97 26 91 26 79 C26 66 32 45 50 45Z', 'url(#ob)', ink()) +
  path('M50 56 C60 56 64 69 64 79 C64 89 58 93 50 93 C42 93 36 89 36 79 C36 69 40 56 50 56Z', '#f7e4c8') +
  move(29, 68, fish) +
  ellipse(33, 75, 6, 5, '#6e4a35', ink(2.2)) + ellipse(68, 76, 6, 5, '#6e4a35', ink(2.2))

const openEyes = eye(35, 35) + eye(65, 35)
const shutEyes = closedEye(35, 35) + closedEye(65, 35)

/** Otter on its back in the water, the way real otters rest. */
const otterFloat =
  gradient('fb', '#8d644b', '#694733') +
  ellipse(72, 55, 70, 13, '#fff', 'opacity=".28"') +
  path('M22 42 C10 32 0 36 -1 44 C8 42 12 50 24 50Z', '#65432f', ink()) +
  path('M16 47 C28 27 80 27 122 36 C130 50 112 61 86 62 C50 64 24 61 16 47Z', 'url(#fb)', ink()) +
  path('M30 44 C46 33 80 33 108 42 C90 55 46 55 30 44Z', '#f7e4c8') +
  ellipse(30, 35, 6, 8, '#5a3b2a', ink(2)) + ellipse(41, 32, 6, 8, '#5a3b2a', ink(2)) +
  move(48, 23, fish, 0.85) +
  ellipse(56, 42, 7, 4.6, '#6e4a35', ink(2)) + ellipse(76, 41, 7, 4.6, '#6e4a35', ink(2)) +
  path('M4 53 C40 66 104 66 140 53 C132 68 12 68 4 53Z', '#5cc3dc', 'opacity=".75"')
const floatHead = (eyes: string) => move(80, 1, otterHead + eyes, 0.62)

const beaverWhole = (eyes: string) => beaverTail + beaverBody + beaverRestingArm + beaverHead + eyes
export const animals = {
  beaverTail: part(beaverTail),
  beaverBody: part(beaverBody),
  beaverHead: part(beaverHead + openEyes),
  beaverHeadShut: part(beaverHead + shutEyes),
  beaverArm: part(beaverArm),
  beaverRestingArm: part(beaverRestingArm),
  beaver: part(beaverWhole(openEyes)),
  beaverHappy: part(beaverWhole(shutEyes)),
  otter: part(otterBody + otterHead + openEyes),
  otterHappy: part(otterBody + otterHead + shutEyes),
  otterFloat: { w: 144, h: 72, body: otterFloat + floatHead(openEyes) },
  otterFloatShut: { w: 144, h: 72, body: otterFloat + floatHead(shutEyes) },
  heart: { w: 40, h: 38, body: heart() },
} satisfies Record<string, Art>

function heart(): string {
  return (
    gradient('he', '#ff7d8f', '#e0405e') +
    path('M20 35 C8 26 3 20 3 13 C3 3 15 1 20 10 C25 1 37 3 37 13 C37 20 32 26 20 35Z', 'url(#he)', `stroke="${LINE}" stroke-width="2.2" stroke-linejoin="round"`) +
    ellipse(12, 11, 3.4, 2.6, '#fff', 'opacity=".75" transform="rotate(-30 12 11)"')
  )
}
