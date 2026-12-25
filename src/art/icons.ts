import { ellipse, ink, path, rect, type Art } from './svg'

const icon = (body: string): Art => ({ w: 48, h: 48, body })
export const icons = {
  shovel: icon(
    path('M36 8 L22 24', 'none', 'stroke="#4b2f1f" stroke-width="9" stroke-linecap="round"') + path('M36 8 L22 24', 'none', 'stroke="#d5a466" stroke-width="4.5" stroke-linecap="round"') +
      path('M31 5 L41 14', 'none', 'stroke="#4b2f1f" stroke-width="7" stroke-linecap="round"') +
      path('M14 20 L27 32 C25 41 15 44 6 42 C4 33 6 23 14 20Z', '#c9d5dd', ink(2.6)) + path('M12 27 L20 34', 'none', 'stroke="#fff" stroke-width="3" stroke-linecap="round"'),
  ),
  fill: icon(
    path('M3 40 C8 24 18 17 25 17 C33 17 41 25 45 40 Q24 47 3 40Z', '#b07a45', ink(2.6)) + path('M14 28 C18 23 22 22 26 22', 'none', 'stroke="#dcae78" stroke-width="3.4" stroke-linecap="round"') +
      path('M24 17 C24 9 18 5 13 6 C13 13 18 17 24 17 C24 10 30 3 37 5 C37 12 32 17 24 17Z', '#7cc254', ink(2.4)),
  ),
  dam: icon(
    path('M2 14 Q8 8 14 14 T26 14 T38 14 T46 14 V24 H2Z', '#5cc3dc', ink(2.4)) +
      [[2, 22], [18, 22], [34, 22], [2, 32], [12, 32], [28, 32]].map(([x, y], i) => rect(x!, y!, i === 2 ? 12 : i === 3 ? 10 : 16, 10, 4, i % 2 ? '#c8935a' : '#a86d3b', ink(2.2))).join('') + rect(38, 32, 8, 10, 4, '#c8935a', ink(2.2)),
  ),
  friends: icon(
    ellipse(24, 32, 11, 9.5, '#c8784a', ink(2.6)) + [[9, 21], [18, 11], [30, 11], [39, 21]].map(([x, y]) => ellipse(x!, y!, 5, 6.4, '#c8784a', ink(2.4))).join('') + ellipse(24, 33, 6, 4.6, '#f3c39d'),
  ),
  sound: icon(path('M5 18 H14 L26 8 V40 L14 30 H5Z', '#6b4a35', ink(2)) + path('M32 17 Q37 24 32 31 M37 11 Q46 24 37 37', 'none', ink(3.6))),
  mute: icon(path('M5 18 H14 L26 8 V40 L14 30 H5Z', '#6b4a35', ink(2)) + path('M32 18 L43 30 M43 18 L32 30', 'none', ink(3.6))),
  close: icon(path('M13 13 L35 35 M35 13 L13 35', 'none', ink(6))),
  menu: icon(path('M10 14 H38 M10 24 H38 M10 34 H38', 'none', ink(5))),
} satisfies Record<string, Art>
