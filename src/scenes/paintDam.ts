import { LINE } from '../art/svg'
import type { Ctx, Pictures } from './paintTerrain'
import { DAM_FOOT, MAP_W, seeded } from './view'

/** Upper edge of the dam wall. */
export const wallTop = (damLevel: number): number => DAM_FOOT - 24 - damLevel * 9

export function paintDam(ctx: Ctx, art: Pictures, damLevel: number): void {
  const random = seeded(17)
  const top = wallTop(damLevel)
  const [left, right] = [-20, MAP_W + 20]
  ctx.lineCap = 'round'

  // Shadow on the grass, and white water where the pond touches the wall
  const shadow = ctx.createLinearGradient(0, DAM_FOOT, 0, DAM_FOOT + 16)
  shadow.addColorStop(0, 'rgba(30,50,20,.38)')
  shadow.addColorStop(1, 'rgba(30,50,20,0)')
  ctx.fillStyle = shadow
  ctx.fillRect(left, DAM_FOOT, right - left, 16)
  ctx.strokeStyle = 'rgba(255,255,255,.6)'
  ctx.lineWidth = 4
  ctx.setLineDash([22, 13, 9, 15])
  ctx.beginPath()
  ctx.moveTo(-12, top - 3)
  ctx.lineTo(MAP_W + 12, top - 3)
  ctx.stroke()
  ctx.setLineDash([])

  // Branches sticking out behind the wall
  for (let x = left + 14; x < right; x += 27 + random() * 16) {
    const lean = (random() - 0.5) * 26
    const height = 9 + random() * 11
    for (const [width, colour] of [[7, LINE], [3.6, '#b98350']] as const) {
      ctx.strokeStyle = colour
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(x, top + 10)
      ctx.lineTo(x + lean, top - height)
      ctx.stroke()
    }
  }

  ctx.fillStyle = '#4a2d1b'
  ctx.beginPath()
  ctx.roundRect(left, top, right - left, DAM_FOOT - top + 3, 8)
  ctx.fill()

  const thick = 12
  const rows = Math.round((DAM_FOOT - top) / (thick - 1))
  for (let row = 0; row < rows; row++) {
    const y = DAM_FOOT + 1 - thick - row * (thick - 1)
    for (let x = left - random() * 40; x < right; ) {
      const length = 50 + random() * 46
      const from = Math.max(left, x)
      const to = Math.min(right, x + length)
      if (to - from > 14) log(ctx, from, y, to - from, thick, random())
      x += length - 1
    }
  }
  // Moss and mud between the logs
  for (let i = 0; i < 15; i++) {
    const x = left + random() * (right - left)
    const y = top + 4 + random() * (DAM_FOOT - top - 6)
    ctx.fillStyle = i % 3 ? '#7dbd4b' : '#6fae45'
    ctx.beginPath()
    ctx.ellipse(x, y, 7 + random() * 6, 3.4, 0, 0, 7)
    ctx.fill()
    ctx.fillStyle = '#b4e07b'
    ctx.beginPath()
    ctx.ellipse(x - 2, y - 1.2, 4, 1.3, 0, 0, 7)
    ctx.fill()
  }
  ctx.drawImage(art.rockA, -48, DAM_FOOT - 48, 62, 54)
  ctx.drawImage(art.rockB, MAP_W - 14, DAM_FOOT - 48, 62, 54)
}

function log(ctx: Ctx, x: number, y: number, length: number, thick: number, shade: number): void {
  const tones = [['#c58d55', '#875329'], ['#b67d48', '#784723'], ['#d19b63', '#955f33']] as const
  const [light, dark] = tones[Math.floor(shade * 3)] ?? tones[0]
  const fill = ctx.createLinearGradient(0, y, 0, y + thick)
  fill.addColorStop(0, light)
  fill.addColorStop(1, dark)
  ctx.fillStyle = fill
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.roundRect(x, y, length, thick, thick / 2)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = 'rgba(75,47,31,.4)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x + 9, y + thick * 0.62)
  ctx.lineTo(x + length * 0.55, y + thick * 0.62)
  ctx.stroke()
  // Cut end with growth rings
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1.6
  ctx.fillStyle = '#f0ca92'
  ctx.beginPath()
  ctx.ellipse(x + length - 5, y + thick / 2, 4.4, thick / 2 - 0.6, 0, 0, 7)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#bd8449'
  ctx.beginPath()
  ctx.ellipse(x + length - 5, y + thick / 2, 1.6, 2.2, 0, 0, 7)
  ctx.fill()
}
