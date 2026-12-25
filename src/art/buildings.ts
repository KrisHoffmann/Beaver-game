import { LINE, ellipse, gradient, ink, move, path, rect, type Art } from './svg'

/** Buildings share one canvas; their feet stand at y = 122. */
const site = (body: string): Art => ({ w: 120, h: 132, body })
const shade = ellipse(60, 119, 50, 10, '#1d3a18', 'opacity=".22"')

/** Roof with overlapping rows of tiles, seen slightly from above. */
function roof(id: string, light: string, dark: string, top: number, bottom: number): string {
  const slope = (y: number) => 22 + ((y - top) / (bottom - top)) * 34
  let rows = ''
  for (let y = top + 13; y < bottom - 3; y += 12) {
    const half = slope(y)
    const count = Math.round(half / 7)
    const step = (half * 2) / count
    rows += `M${60 - half} ${y} ` + `q${step / 2} 8 ${step} 0 `.repeat(count)
  }
  return (
    gradient(id, light, dark) +
    path(`M38 ${top} H82 L116 ${bottom} Q60 ${bottom + 10} 4 ${bottom} Z`, `url(#${id})`, ink(2.8)) +
    path(rows, 'none', `stroke="${LINE}" stroke-width="1.8" opacity=".38"`) +
    path(`M41 ${top + 5} L20 ${bottom - 14}`, 'none', 'stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".35"') +
    rect(35, top - 4, 50, 8, 4, light, ink())
  )
}
const windowAt = (x: number, y: number, glow = '#ffe9a3') =>
  rect(x, y, 16, 16, 3, glow, ink(2.2)) + path(`M${x + 8} ${y} V${y + 16} M${x} ${y + 8} H${x + 16}`, 'none', ink(1.6))
const logWall = (id: string, light: string, dark: string) =>
  gradient(id, light, dark) + rect(16, 72, 88, 48, 5, `url(#${id})`, ink(2.8)) +
  path('M18 84 H102 M18 96 H102 M18 108 H102', 'none', `stroke="${LINE}" stroke-width="1.8" opacity=".4"`)

function grove(leaf: [string, string, string], trunk: string): Art {
  const tree = (x: number, y: number, s: number, id: string) =>
    move(x, y,
      path('M-5 0 C-3 -10 -3 -16 -4 -26 H5 C4 -16 4 -10 7 0Z', trunk, ink(2.6 / s)) +
      gradient(id, leaf[0], leaf[1]) +
      path('M0 -84 C14 -86 22 -76 20 -67 C32 -65 35 -49 26 -42 C29 -29 14 -21 4 -26 C-6 -20 -24 -24 -24 -38 C-36 -44 -33 -62 -20 -65 C-21 -77 -11 -85 0 -84Z', `url(#${id})`, ink(2.6 / s)) +
      path('M-14 -62 C-14 -71 -7 -77 1 -76 M-24 -46 C-26 -52 -22 -57 -17 -57', 'none', `stroke="${leaf[2]}" stroke-width="4.5" stroke-linecap="round"`) +
      path('M4 -58 q4 5 9 1 M-8 -44 q4 5 9 1 M12 -40 q3 4 7 0', 'none', `stroke="${LINE}" stroke-width="1.8" stroke-linecap="round" opacity=".3"`), s)
  return site(shade + tree(34, 104, 1, 'ta') + tree(86, 102, 1.02, 'tb') + tree(60, 122, 1.08, 'tc'))
}

function bush(leaf: [string, string, string], fruit: string | null): Art {
  const spots = [[30, 88], [48, 76], [70, 82], [90, 92], [40, 104], [61, 99], [80, 108]] as const
  return site(
    shade + gradient('bu', leaf[0], leaf[1]) +
      path('M14 104 C4 92 12 76 26 77 C28 62 48 56 60 64 C74 54 94 64 95 78 C110 78 116 95 106 106 C102 120 84 122 60 121 C36 122 18 120 14 104Z', 'url(#bu)', ink(2.8)) +
      path('M30 80 C32 71 42 66 50 68 M72 68 C79 64 88 70 89 77', 'none', `stroke="${leaf[2]}" stroke-width="4.5" stroke-linecap="round"`) +
      (fruit
        ? spots.map(([x, y]) => ellipse(x, y, 6.4, 6.4, fruit, ink(2)) + ellipse(x - 2, y - 2, 1.9, 1.6, '#fff', 'opacity=".8"')).join('')
        : ''),
  )
}

const GREEN: [string, string, string] = ['#7ccf52', '#3a9a45', '#c4f08a']
const DRY: [string, string, string] = ['#cdb76a', '#a08a48', '#e6d694']

/** Beaver lodge: a dome of branches. */
function lodge(level: number): Art {
  const sticks = [[14, 104, 50, 66], [24, 116, 66, 72], [44, 118, 88, 80], [70, 118, 104, 96], [18, 88, 60, 56], [40, 62, 84, 84], [60, 58, 100, 88], [34, 74, 78, 110]]
  return site(
    shade + gradient('lo', '#a87242', '#6b4426') +
      path('M8 118 C6 80 32 54 60 54 C88 54 114 80 112 118 Q60 128 8 118Z', 'url(#lo)', ink(2.8)) +
      sticks.map(([a, b, c, d]) => path(`M${a} ${b} L${c} ${d}`, 'none', `stroke="${LINE}" stroke-width="7.5" stroke-linecap="round"`) + path(`M${a} ${b} L${c} ${d}`, 'none', 'stroke="#c8935a" stroke-width="4" stroke-linecap="round"')).join('') +
      path('M40 121 V104 C40 86 80 86 80 104 V121 Q60 125 40 121Z', '#3b2418', ink(2.8)) +
      path('M47 121 V106 C47 95 73 95 73 106 V121Z', '#5b3a26') +
      path('M24 66 C30 58 42 54 50 56 C46 62 34 68 24 66Z', '#7cc254', ink(2)) +
      (level >= 2 ? path('M84 66 V22', 'none', ink(4)) + path('M85 23 C94 17 100 29 111 23 V42 C100 48 94 36 85 42Z', '#f0586a', ink(2.4)) : '') +
      (level >= 3
        ? [18, 30, 90, 102].map((x, i) => ellipse(x, 117, 5.5, 5.5, i % 2 ? '#ffd64f' : '#ff9ec0', ink(1.8)) + ellipse(x, 117, 1.8, 1.8, '#fff')).join('') +
          ellipse(60, 80, 7, 7, '#ffe9a3', ink(2.4))
        : ''),
  )
}

/** The otter's holt: a grassy mound with a round door and a jetty. */
function holt(home: boolean): Art {
  return site(
    shade + gradient('mo', '#93d560', '#4da047') +
      path('M8 112 C10 74 34 52 62 52 C90 52 112 78 112 112 Q60 126 8 112Z', 'url(#mo)', ink(2.8)) +
      path('M26 78 C34 66 46 60 56 60', 'none', 'stroke="#d0f49c" stroke-width="5" stroke-linecap="round"') +
      ellipse(60, 94, 24, 24, '#8b5a33', ink(2.8)) +
      ellipse(60, 94, 17.5, 17.5, home ? '#2f9fc4' : '#4a3122', ink(2.2)) +
      (home
        ? path('M60 77 V111 M43 94 H77', 'none', ink(2)) + ellipse(68, 98, 2.6, 2.6, '#ffd64f', ink(1.4)) +
          path('M88 60 C88 44 98 40 100 34', 'none', ink(3)) + move(84, 16, path('M4 10 C10 0 26 0 33 9 L42 3 L41 18 L33 12 C26 20 10 20 4 10Z', '#ffa94f', ink(2.4)), 0.8)
        : path('M44 86 L77 101 M44 102 L76 87', 'none', `stroke="${LINE}" stroke-width="8" stroke-linecap="round"`) + path('M44 86 L77 101 M44 102 L76 87', 'none', 'stroke="#d5a466" stroke-width="4.4" stroke-linecap="round"')) +
      path('M32 124 L40 108 H80 L88 124Z', '#d5a466', ink(2.6)) + path('M37 114 H83 M34 119 H86', 'none', `stroke="${LINE}" stroke-width="1.6" opacity=".45"`) +
      path('M12 118 C8 100 12 92 10 80 M18 119 C18 104 23 98 22 88', 'none', 'stroke="#3f8d3f" stroke-width="3.4" stroke-linecap="round"') +
      rect(7, 70, 7, 16, 3.5, '#8b5a33', ink(1.8)) + rect(19, 78, 7, 15, 3.5, '#8b5a33', ink(1.8)),
  )
}

const kitchen = site(
  shade + gradient('kw', '#fff3d6', '#eed2a0') +
    rect(82, 18, 16, 34, 3, '#c97857', ink(2.6)) + rect(79, 14, 22, 8, 3, '#e39a78', ink(2.4)) +
    rect(18, 70, 84, 51, 6, 'url(#kw)', ink(2.8)) + path('M18 112 H102', 'none', 'stroke="#c99a62" stroke-width="5"') +
    roof('kr', '#48c9bb', '#1b8f8d', 30, 74) +
    path('M67 121 V97 C67 86 91 86 91 97 V121Z', '#b8703a', ink(2.6)) + ellipse(85, 107, 2, 2, '#ffd64f') +
    rect(27, 92, 30, 17, 3, '#ffe08a', ink(2.4)) + path('M42 92 V109', 'none', ink(1.8)) +
    path('M23 84 H61 L64 94 C60 99 56 99 53 94 C50 99 46 99 43 94 C40 99 36 99 33 94 C30 99 24 99 20 94Z', '#fff', ink(2.4)) +
    path('M33 84 H41 L43 94 C40 99 36 99 33 94Z M51 84 H61 L64 94 C60 99 56 99 53 94Z', '#f0586a', ink(1.8)) +
    rect(24, 109, 36, 6, 2.5, '#a9683a', ink(2)) +
    [30, 42, 54].map((x) => ellipse(x, 107, 4, 4, '#ff9ec0', ink(1.5))).join(''),
)
const kitchenSite = site(
  shade + path('M12 118 L24 96 H96 L108 118 Q60 126 12 118Z', '#c9a26a', ink(2.6)) +
    path('M28 112 V62 M92 112 V62 M28 66 H92 M28 88 H92 M28 88 L60 66 L92 88', 'none', `stroke="${LINE}" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"`) +
    path('M28 112 V62 M92 112 V62 M28 66 H92 M28 88 H92 M28 88 L60 66 L92 88', 'none', 'stroke="#e3b06c" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"') +
    rect(38, 92, 44, 24, 4, '#fff3d6', ink(2.6)) +
    // Pot on the sign
    path('M52 101 H68 V108 C68 112 52 112 52 108Z', '#5f7480', ink(2)) + path('M50 101 H70 M60 98 V96', 'none', ink(2.4)),
)

export const buildings = {
  trees: grove(GREEN, '#8b5a33'),
  treesDry: grove(DRY, '#8d7350'),
  berries: bush(GREEN, '#7a4be0'),
  berriesDry: bush(DRY, null),
  sawmill: site(
    shade + logWall('sw', '#e2a865', '#b27438') + windowAt(24, 82) + windowAt(80, 82) + roof('sr', '#ffa353', '#dd6324', 32, 76),
  ),
  sawmillDry: site(shade + logWall('sw', '#c9b390', '#a08a66') + windowAt(24, 82, '#8d8674') + windowAt(80, 82, '#8d8674') + roof('sr', '#c0ab8b', '#98836a', 32, 76)),
  sawBlade: { w: 44, h: 44, body: blade() },
  storage: site(
    shade + gradient('bw', '#f0685a', '#c43c3a') + rect(14, 66, 92, 55, 5, 'url(#bw)', ink(2.8)) +
      path('M30 68 V119 M90 68 V119', 'none', `stroke="${LINE}" stroke-width="1.6" opacity=".35"`) +
      path('M60 14 L108 42 L116 70 H100 L94 50 L60 30 L26 50 L20 70 H4 L12 42Z', '#8a4a3a', ink(2.8)) +
      path('M60 30 L94 50 L100 70 H20 L26 50Z', '#e0544b', ink(2.4)) +
      path('M60 18 L20 42', 'none', 'stroke="#d98c74" stroke-width="4" stroke-linecap="round"') +
      ellipse(60, 54, 9.5, 9.5, '#ffe9a3', ink(2.4)) + path('M60 45 V63 M51 54 H69', 'none', ink(1.8)) +
      rect(36, 78, 48, 43, 3, '#fff3d6', ink(2.8)) + rect(41, 83, 38, 38, 2, '#5b3324', ink(2)) +
      path('M42 120 L42 84 M78 120 L78 84', 'none', ink(1.5)),
  ),
  hut1: lodge(1),
  hut2: lodge(2),
  hut3: lodge(3),
  holt: holt(true),
  holtEmpty: holt(false),
  kitchen,
  kitchenSite,
} satisfies Record<string, Art>

function blade(): string {
  const teeth = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6
    const at = (r: number, d: number) => `${22 + Math.cos(a + d) * r} ${22 + Math.sin(a + d) * r}`
    return `${i ? 'L' : 'M'}${at(16, 0)} L${at(20.5, 0.16)} L${at(16, 0.4)}`
  }).join(' ')
  return (
    gradient('bl', '#f4f8fa', '#a3b2bd') + path(`${teeth}Z`, 'url(#bl)', ink(2)) +
    path('M22 9 A13 13 0 0 1 35 22 M22 35 A13 13 0 0 1 9 22', 'none', 'stroke="#8495a1" stroke-width="1.8"') +
    ellipse(22, 22, 5, 5, '#f0586a', ink(2))
  )
}
