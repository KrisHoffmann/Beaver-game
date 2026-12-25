import type { Good } from '../sim/goods'
import { ellipse, gradient, ink, path, rect, type Art } from './svg'

const item = (body: string): Art => ({ w: 48, h: 44, body })
const berry = (x: number, y: number) =>
  ellipse(x, y, 8.5, 8.5, 'url(#gb)', ink(2.2)) + ellipse(x - 2.6, y - 3, 2.6, 2, '#fff', 'opacity=".75"')

export const goods: Record<Good, Art> = {
  log: item(
    gradient('gl', '#a86d3b', '#6f4323') +
      path('M10 13 H36 V32 H10 C3 32 3 13 10 13Z', 'url(#gl)', ink()) +
      path('M12 18 H26 M10 24 H22 M14 29 H28', 'none', 'stroke="#54321b" stroke-width="1.6" stroke-linecap="round" opacity=".7"') +
      ellipse(36, 22.5, 7.5, 9.6, '#f3cf97', ink()) +
      ellipse(36, 22.5, 4, 5.6, 'none', 'stroke="#c08a4e" stroke-width="1.6"') + ellipse(36, 22.5, 1.2, 1.8, '#a86d3b') +
      path('M18 13 C18 6 25 5 27 7 C27 11 23 13 18 13Z', '#7cc254', ink(1.8)),
  ),
  plank: item(
    gradient('gp', '#ffdf9b', '#e5ae5c') +
      path('M5 28 L31 34 L43 27 L17 21Z', 'url(#gp)', ink()) + path('M5 28 V33 L31 39 V34 M31 39 L43 32 V27', '#c4863d', ink()) +
      path('M5 18 L31 24 L43 17 L17 11Z', 'url(#gp)', ink()) + path('M5 18 V23 L31 29 V24Z', '#d79a4c', ink()) +
      path('M31 29 L43 22 V17 L31 24Z', '#b87a34', ink()) +
      path('M16 16 L32 20 M20 13.5 L29 15.5', 'none', 'stroke="#c98f45" stroke-width="1.5" stroke-linecap="round"'),
  ),
  fish: item(
    gradient('gf', '#ffc069', '#ee7430') +
      path('M33 22 L45 11 C43 19 43 25 45 33Z', '#e8662a', ink()) + path('M17 13 C21 5 28 6 30 13Z', '#e8662a', ink()) +
      path('M3 23 C9 10 26 9 37 22 C26 35 9 35 3 23Z', 'url(#gf)', ink()) +
      path('M8 27 C15 33 25 32 32 25 C25 29 15 30 8 27Z', '#fff1d6', 'opacity=".85"') +
      path('M18 14 C21 19 21 26 18 31', 'none', 'stroke="#fff" stroke-width="2" opacity=".75"') +
      ellipse(11, 20, 2.8, 3, '#2c1a12') + ellipse(11.8, 19, 1, 1, '#fff'),
  ),
  berry: item(
    gradient('gb', '#9d6df0', '#5b35b5') +
      path('M23 14 C18 4 30 1 35 5 C33 11 28 14 23 14Z', '#6fbf4b', ink(2)) +
      berry(14, 21) + berry(32, 20) + berry(23, 32),
  ),
  pie: item(
    gradient('gpc', '#ffd27a', '#dd8a32') +
      path('M5 25 H43 L37 38 H11Z', '#d6dde3', ink()) + path('M16 27 L18 37 M24 27 V37 M32 27 L30 37', 'none', 'stroke="#93a1ac" stroke-width="1.8"') +
      path('M3 25 C5 9 43 9 45 25 C40 29 8 29 3 25Z', 'url(#gpc)', ink()) +
      path('M14 14 L30 26 M24 12 L38 21 M34 14 L18 26 M24 12 L10 21', 'none', 'stroke="#b8661f" stroke-width="2.2" stroke-linecap="round"') +
      path('M16 7 C14 4 18 3 16 0 M25 6 C23 3 27 2 25 0 M34 7 C32 4 36 3 34 0', 'none', 'stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".9"'),
  ),
  jam: item(
    gradient('gj', '#a878f5', '#6135b8') +
      path('M10 15 H38 V36 C38 41 35 42 32 42 H16 C13 42 10 41 10 36Z', 'url(#gj)', ink()) +
      path('M14 19 V34', 'none', 'stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"') +
      rect(17, 23, 17, 12, 2, '#fff6df', ink(1.8)) + ellipse(25.5, 29, 3.4, 3.4, '#6135b8') +
      path('M7 13 C9 3 39 3 41 13 L38 17 L34 14 L29 17 L24 14 L19 17 L14 14 L10 17Z', '#f0586a', ink()) +
      path('M16 7 L15 13 M24 5 V13 M32 7 L33 13', 'none', 'stroke="#fff" stroke-width="2" opacity=".8"'),
  ),
}
