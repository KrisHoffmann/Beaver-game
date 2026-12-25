import { ellipse, gradient, ink, path, type Art } from './svg'

const stone = (body: string): Art => ({ w: 100, h: 84, body })
export const nature = {
  rockA: stone(
    ellipse(50, 73, 46, 9, '#1d3a18', 'opacity=".22"') + gradient('ra', '#c5ccd6', '#7f8a99') +
      path('M8 68 C2 48 18 24 38 20 C52 8 76 18 82 34 C96 42 98 62 90 70 Q50 80 8 68Z', 'url(#ra)', ink(3)) +
      path('M22 46 C26 34 36 27 46 27', 'none', 'stroke="#eef2f6" stroke-width="5.5" stroke-linecap="round"') +
      path('M58 34 L66 46 L60 56 M80 48 L84 56', 'none', 'stroke="#5f6977" stroke-width="2.4" stroke-linecap="round" opacity=".7"') +
      path('M10 70 C16 58 30 60 34 68 C40 62 50 66 50 74 Q28 78 10 70Z', '#79bd4f', ink(2.4)),
  ),
  rockB: stone(
    ellipse(50, 73, 46, 9, '#1d3a18', 'opacity=".22"') + gradient('rb', '#d3cbc6', '#938a88') +
      path('M44 69 C40 44 56 30 70 32 C88 34 98 54 93 70Z', 'url(#rb)', ink(3)) +
      path('M6 70 C2 46 20 26 36 30 C54 34 62 54 58 72 Q30 80 6 70Z', 'url(#rb)', ink(3)) +
      path('M18 50 C21 41 27 37 34 38 M66 43 C71 39 77 40 80 44', 'none', 'stroke="#f6f1ee" stroke-width="5" stroke-linecap="round"') +
      path('M52 74 C56 62 70 62 74 70 C80 64 90 66 92 72 Q74 80 52 74Z', '#79bd4f', ink(2.4)),
  ),
  pine: {
    w: 80,
    h: 124,
    body:
      ellipse(40, 115, 30, 7, '#16331c', 'opacity=".25"') + path('M34 116 V96 H46 V116Z', '#7a4c2c', ink(2.8)) +
      gradient('pi', '#4fa35a', '#22663f') +
      path('M40 48 L74 98 Q62 106 54 99 Q46 108 38 100 Q26 108 6 98Z', 'url(#pi)', ink(2.8)) +
      path('M40 26 L66 72 Q56 79 49 73 Q41 81 33 74 Q24 80 14 72Z', 'url(#pi)', ink(2.8)) +
      path('M40 4 L58 46 Q50 53 43 47 Q34 54 22 46Z', 'url(#pi)', ink(2.8)) +
      path('M36 20 L30 36 M30 52 L23 65 M26 80 L17 92', 'none', 'stroke="#93d97e" stroke-width="3.6" stroke-linecap="round" opacity=".8"'),
  },
  lily: {
    w: 60,
    h: 40,
    body:
      path('M30 22 L50 9 C62 18 58 36 30 37 C2 36 0 12 26 8Z', '#5cb85a', ink(2.2)) + path('M30 22 L12 16 M30 22 L20 32 M30 22 L42 31', 'none', 'stroke="#3d8f45" stroke-width="1.8"') +
      path('M22 18 C14 8 22 4 26 9 C26 0 34 0 34 9 C40 4 46 9 38 18Z', '#ffb3d0', ink(2)) + ellipse(30, 15, 3, 2.4, '#ffe27a'),
  },
  reeds: {
    w: 50,
    h: 80,
    body:
      path('M12 78 C10 50 16 36 12 18 M26 78 C26 48 24 30 28 10 M38 78 C40 56 36 44 42 28 M20 78 C18 62 6 56 4 48 M32 78 C34 66 46 62 47 54', 'none', 'stroke="#3f8d3f" stroke-width="4" stroke-linecap="round"') +
      [[12, 14], [28, 6], [42, 24]].map(([x, y]) => `<rect x="${x! - 4}" y="${y}" width="8" height="20" rx="4" fill="#8b5a33" ${ink(2)}/>`).join(''),
  },
  butterfly: {
    w: 30,
    h: 26,
    body: path('M15 13 C8 -2 -1 4 3 13 C0 22 10 26 15 14 C20 26 30 22 27 13 C31 4 22 -2 15 13Z', '#fff', ink(1.8)) + path('M15 8 V20', 'none', ink(2.4)),
  },
} satisfies Record<string, Art>
