import type { ArtName } from '../art'
import { COLS, DAM_ROW, ROWS, buildingAt, isRock, tileAt } from '../sim/map'
import { paintDam, wallTop } from './paintDam'
import { DAM_FOOT, MAP_W, TILE, centre, seeded, type Point } from './view'

export type Ctx = CanvasRenderingContext2D
export type Pictures = Record<ArtName, HTMLCanvasElement>

/** Painted area around the map, so tall and wide screens never show an edge. */
export const MARGIN = { x: 170, top: 250, bottom: 190 }
export const PAINT_W = MAP_W + MARGIN.x * 2
export const PAINT_H = ROWS * TILE + MARGIN.top + MARGIN.bottom

/** Paint the landscape: forest, pond, dam and meadow. `reach` is the number of watered rows. */
export function paintTerrain(ctx: Ctx, art: Pictures, damLevel: number, reach: number): void {
  const bottom = ROWS * TILE + MARGIN.bottom
  const left = -MARGIN.x
  ctx.fillStyle = '#93cf5a'
  ctx.fillRect(left, -MARGIN.top, PAINT_W, PAINT_H)
  blotches(ctx, 11, 70, [left, -MARGIN.top, PAINT_W, PAINT_H], ['#a9dd6a', '#7fbf4d', '#b7e277'], 0.4)

  if (reach < ROWS - DAM_ROW - 1) paintDryLand(ctx, DAM_FOOT + reach * TILE, bottom)
  scatterPlants(ctx, DAM_FOOT + reach * TILE)

  const shore = (DAM_ROW - damLevel) * TILE + 6
  paintForestFloor(ctx, shore)
  paintPond(ctx, art, shore, damLevel)
  paintPines(ctx, art, shore)
  paintDam(ctx, art, damLevel)

  for (let i = 0; i < COLS * ROWS; i++) {
    const tile = tileAt(i)
    if (!isRock(tile)) continue
    const c = centre(tile)
    ctx.drawImage((tile.x + tile.y) % 2 ? art.rockA : art.rockB, c.x - 26, c.y - 23, 52, 44)
  }
}

/** Soft round patches of colour, so large areas do not look flat. */
function blotches(ctx: Ctx, seed: number, count: number, area: [number, number, number, number], colours: string[], alpha: number) {
  const random = seeded(seed)
  for (let i = 0; i < count; i++) {
    const x = area[0] + random() * area[2]
    const y = area[1] + random() * area[3]
    const r = 26 + random() * 60
    const fill = ctx.createRadialGradient(x, y, 0, x, y, r)
    const colour = colours[Math.floor(random() * colours.length)]!
    fill.addColorStop(0, colour)
    fill.addColorStop(1, `${colour}00`)
    ctx.globalAlpha = alpha
    ctx.fillStyle = fill
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  ctx.globalAlpha = 1
}

function wavyEdge(y: number, size: number, seed: number): Point[] {
  const random = seeded(seed)
  const points: Point[] = []
  for (let x = -MARGIN.x - 20; x <= MAP_W + MARGIN.x + 30; x += 26) points.push({ x, y: y + (random() - 0.5) * size })
  return points
}

function smooth(ctx: Ctx, points: Point[]): void {
  points.forEach((p, i) => {
    const next = points[i + 1]
    if (next) ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) / 2, (p.y + next.y) / 2)
    else ctx.lineTo(p.x, p.y)
  })
}

function paintDryLand(ctx: Ctx, top: number, bottom: number): void {
  const area = (offset: number) => {
    const points = wavyEdge(top + offset, 20, 5)
    ctx.beginPath()
    ctx.moveTo(-MARGIN.x, bottom)
    ctx.lineTo(-MARGIN.x, top + offset)
    smooth(ctx, points)
    ctx.lineTo(MAP_W + MARGIN.x, bottom)
    ctx.closePath()
  }
  for (const [offset, colour] of [[-9, '#a9cf62'], [-3, '#c3cd70'], [4, '#dcc983']] as const) {
    area(offset)
    ctx.fillStyle = colour
    ctx.fill()
  }
  ctx.save()
  ctx.clip()
  blotches(ctx, 23, 34, [-MARGIN.x, top, PAINT_W, bottom - top], ['#ead9a0', '#cdb66e', '#e5cf90'], 0.55)
  const random = seeded(77)
  ctx.lineCap = 'round'
  for (let i = 0; i < 34; i++) {
    const x = -MARGIN.x + random() * PAINT_W
    const y = top + 18 + random() * (bottom - top)
    if (i % 2) {
      // Small cracks in the dry earth
      ctx.strokeStyle = '#b89c58'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 7, y + 4)
      ctx.lineTo(x + 13, y + 1)
      ctx.moveTo(x + 7, y + 4)
      ctx.lineTo(x + 6, y + 10)
      ctx.stroke()
    } else tuft(ctx, x, y, '#b5a052', '#cbb868')
  }
  ctx.restore()
}

function tuft(ctx: Ctx, x: number, y: number, dark: string, light: string): void {
  ctx.lineCap = 'round'
  for (const [dx, h, colour] of [[-5, 7, dark], [5, 7, dark], [-1.5, 11, light], [2, 9, dark]] as const) {
    ctx.strokeStyle = colour
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(x + dx * 0.3, y)
    ctx.quadraticCurveTo(x + dx * 0.4, y - h * 0.6, x + dx, y - h)
    ctx.stroke()
  }
}

function flower(ctx: Ctx, x: number, y: number, colour: string): void {
  ctx.fillStyle = '#4c933c'
  ctx.fillRect(x - 0.8, y, 1.6, 6)
  ctx.fillStyle = colour
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * 3, y + Math.sin(a) * 2.7, 2.3, 0, 7)
    ctx.fill()
  }
  ctx.fillStyle = '#ffd34d'
  ctx.beginPath()
  ctx.arc(x, y, 1.9, 0, 7)
  ctx.fill()
}

function scatterPlants(ctx: Ctx, dryFrom: number): void {
  const random = seeded(41)
  for (let i = 0; i < 95; i++) {
    const x = -MARGIN.x + random() * PAINT_W
    const y = DAM_FOOT + 16 + random() * (ROWS * TILE + MARGIN.bottom - DAM_FOOT - 20)
    const kind = random()
    const colour = ['#ffffff', '#ffe066', '#ffa9c9', '#c9a4ff'][Math.floor(random() * 4)]!
    if (y > dryFrom - 12 || buildingAt({ x: Math.floor(x / TILE), y: Math.floor(y / TILE) })) continue
    if (kind < 0.6) tuft(ctx, x, y, '#62aa3f', '#c0ec83')
    else for (const [dx, dy] of [[0, 0], [9, 4], [-6, 6]] as const) flower(ctx, x + dx, y + dy, colour)
  }
}

function paintForestFloor(ctx: Ctx, shore: number): void {
  const fill = ctx.createLinearGradient(0, -MARGIN.top, 0, shore)
  fill.addColorStop(0, '#2f7a4c')
  fill.addColorStop(0.65, '#5ba552')
  fill.addColorStop(1, '#86c457')
  ctx.fillStyle = fill
  ctx.fillRect(-MARGIN.x, -MARGIN.top, PAINT_W, shore + MARGIN.top + 40)
}

function pondShape(ctx: Ctx, shore: number, grow: number): void {
  const random = seeded(9)
  ctx.beginPath()
  ctx.moveTo(-16 - grow, DAM_FOOT)
  ctx.lineTo(-14 - grow, shore + 34)
  ctx.quadraticCurveTo(-12 - grow, shore + 4 - grow, 24, shore + 2 - grow)
  for (let x = 48; x < MAP_W - 40; x += 48) {
    const y = shore + (random() - 0.5) * 20 - grow
    ctx.quadraticCurveTo(x, y, x + 24, shore + (random() - 0.5) * 8 - grow)
  }
  ctx.quadraticCurveTo(MAP_W + 12 + grow, shore + 2 - grow, MAP_W + 14 + grow, shore + 36)
  ctx.lineTo(MAP_W + 16 + grow, DAM_FOOT)
  ctx.closePath()
}

function paintPond(ctx: Ctx, art: Pictures, shore: number, level: number): void {
  for (const [grow, colour] of [[13, '#6fae48'], [9, '#f0dda6'], [3, '#cfae74']] as const) {
    pondShape(ctx, shore, grow)
    ctx.fillStyle = colour
    ctx.fill()
  }
  pondShape(ctx, shore, 0)
  const water = ctx.createLinearGradient(0, shore, 0, wallTop(level) + 16)
  water.addColorStop(0, '#7ddfe6')
  water.addColorStop(0.35, '#46b8d6')
  water.addColorStop(1, ['#3aa6cc', '#2b8fbd', '#1f78a8'][level - 1] ?? '#1f78a8')
  ctx.fillStyle = water
  ctx.fill()
  ctx.save()
  ctx.clip()
  blotches(ctx, 61, 14, [0, shore + 30, MAP_W, DAM_FOOT - shore], ['#2683b3', '#5fcbe0'], 0.3)
  ctx.strokeStyle = 'rgba(255,255,255,.55)'
  ctx.lineWidth = 5
  pondShape(ctx, shore, -5)
  ctx.stroke()
  ctx.restore()

  ctx.drawImage(art.lily, 26, shore + 16, 34, 23)
  ctx.drawImage(art.lily, 62, shore + 28, 24, 16)
  ctx.drawImage(art.lily, 300, shore + 14, 30, 20)
  for (const [x, y, h] of [[-12, 26, 46], [8, 6, 36], [350, 2, 40], [372, 22, 48]] as const) {
    ctx.drawImage(art.reeds, x, shore + y - h + 14, h * 0.62, h)
  }
}

function paintPines(ctx: Ctx, art: Pictures, shore: number): void {
  const random = seeded(29)
  const trees: (Point & { size: number })[] = []
  for (let y = -MARGIN.top + 40; y < shore - 6; y += 21) {
    for (let x = -MARGIN.x; x < MAP_W + MARGIN.x + 20; x += 46) {
      trees.push({ x: x + random() * 34, y: y + random() * 12, size: 38 + random() * 14 })
    }
  }
  // Woods along both sides and below the meadow frame the map on wide screens.
  for (let y = shore; y < ROWS * TILE + MARGIN.bottom + 40; y += 34) {
    for (const x of [-160, -126, -92, -58, MAP_W + 58, MAP_W + 94, MAP_W + 128, MAP_W + 162]) trees.push({ x: x + random() * 16, y: y + random() * 16, size: 42 + random() * 12 })
  }
  for (let x = -40; x < MAP_W + 60; x += 40) {
    for (const y of [82, 116, 150, 190]) trees.push({ x: x + random() * 22, y: ROWS * TILE + y, size: 42 + random() * 12 })
  }
  for (const { x, y, size } of trees.sort((a, b) => a.y - b.y)) {
    ctx.drawImage(art.pine, x - size / 2, y - size * 1.43, size, size * 1.55)
  }
}
