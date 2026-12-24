import { INK, type G } from './view'

export type Mood = 'rest' | 'walk' | 'work'

/** The repair beaver. `x, y` is where its feet touch the ground; `facing` is 1 for right, -1 for left. */
export function drawBeaver(g: G, x: number, y: number, mood: Mood, facing: 1 | -1, time: number, happy: boolean): void {
  const step = mood === 'walk' ? Math.sin(time / 70) : 0
  const hop = happy ? Math.abs(Math.sin(time / 110)) * 8 : Math.abs(step) * 2.5
  const breathe = Math.sin(time / 500) * 0.6
  const px = (dx: number) => x + dx * facing
  g.fillStyle(0x000000, 0.18).fillEllipse(x, y, 32, 8)
  const b = y - hop

  // Flat tail with a criss-cross pattern; it slaps now and then.
  const slap = mood === 'rest' && time % 3200 < 260 ? -6 : 0
  g.fillStyle(0x4b3322).fillEllipse(px(-18), b - 6 + slap, 20, 12)
  g.lineStyle(1, 0x7a5a40)
  g.lineBetween(px(-24), b - 8 + slap, px(-14), b - 3 + slap).lineBetween(px(-24), b - 4 + slap, px(-14), b - 9 + slap)

  g.fillStyle(0x5e3d25)
  g.fillEllipse(x - 6, b - 1 - Math.max(0, step) * 3, 11, 6).fillEllipse(x + 6, b - 1 - Math.max(0, -step) * 3, 11, 6)
  g.fillStyle(0x9b6536).fillEllipse(x, b - 12, 27 + breathe, 25)
  g.fillStyle(0xd9a774).fillEllipse(px(2), b - 10, 16, 17)

  // Head
  const h = b - 28 + breathe
  g.fillStyle(0x7a4c28).fillCircle(x - 11, h - 6, 4.5).fillCircle(x + 11, h - 6, 4.5)
  g.fillStyle(0xa9713f).fillEllipse(x, h, 29, 24)
  g.fillStyle(0xe5bd8f).fillEllipse(px(3), h + 5, 18, 11)
  g.fillStyle(0xf09a8c, 0.7).fillCircle(px(-8), h + 4, 3).fillCircle(px(12), h + 4, 3)
  g.fillStyle(0xffffff).fillRect(px(3) - 3, h + 7, 6, 6)
  g.lineStyle(1, 0xc9b79f).lineBetween(px(3), h + 7, px(3), h + 13)
  g.fillStyle(INK).fillEllipse(px(3), h + 1.5, 8, 5)
  if (happy || time % 4100 < 130) {
    g.lineStyle(2, INK).lineBetween(px(-6), h - 3, px(-2), h - 3).lineBetween(px(8), h - 3, px(12), h - 3)
  } else {
    g.fillCircle(px(-4), h - 3, 2.8).fillCircle(px(10), h - 3, 2.8)
    g.fillStyle(0xffffff).fillCircle(px(-3), h - 4, 1).fillCircle(px(11), h - 4, 1)
  }

  // Hard hat
  g.fillStyle(0xf2b632).fillEllipse(x, h - 14, 23, 14)
  g.fillStyle(0xffd466).fillEllipse(x - 3, h - 17, 10, 5)
  g.fillStyle(0xd99a1c).fillRoundedRect(x - 14, h - 11, 28, 3.5, 1.7)

  if (mood === 'work') {
    const swing = Math.sin(time / 90) * 0.7 - 0.5
    const hx = px(13)
    const hy = b - 14
    const tx = hx + Math.cos(swing) * 15 * facing
    const ty = hy + Math.sin(swing) * 15
    g.lineStyle(3, 0x7a4c28).lineBetween(hx, hy, tx, ty)
    g.fillStyle(0x7f8b96).fillRoundedRect(tx - 5, ty - 4, 10, 8, 2)
  }
  if (happy) drawHeart(g, x, h - 32)
}

function drawHeart(g: G, x: number, y: number): void {
  g.fillStyle(0xe8536b).fillCircle(x - 4, y, 4.6).fillCircle(x + 4, y, 4.6).fillTriangle(x - 8.2, y + 2, x + 8.2, y + 2, x, y + 11)
}
