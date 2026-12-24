import { hasWater, type BaseState, type Building } from '../sim/base'
import { DIRS, machineAt, type Tile } from '../sim/map'
import { RECIPES, connections, missing } from '../sim/status'
import { INK, IN_COLOUR, OUT_COLOUR, TILE, centre, drawArrow, drawGoods, type G } from './view'

export function drawBuildings(g: G, state: BaseState, time: number): void {
  for (const building of state.buildings) {
    const c = centre(building.tile)
    const wet = hasWater(state, building.tile)
    g.fillStyle(0x000000, 0.14).fillEllipse(c.x, c.y + 19, 46, 13)
    if (building.kind === 'trees') drawTrees(g, c, wet, time)
    else if (building.kind === 'sawmill') drawSawmill(g, c, wet, wet && building.input > 0, time)
    else if (building.kind === 'storage') drawStorage(g, c, state)
    else drawHut(g, c, state.hutLevel)
  }
}

/** Arrows at the connections and signs above machines; drawn on top of everything else. */
export function drawSigns(g: G, state: BaseState, dragging: boolean, time: number): void {
  for (const building of state.buildings) {
    if (building.kind === 'hut') continue
    const c = centre(building.tile)
    const linked = connections(state, building)
    for (const dir of DIRS) {
      const offset = { x: [0, 25, 0, -25][dir] ?? 0, y: [-25, 0, 25, 0][dir] ?? 0 }
      if (linked.in.includes(dir)) drawArrow(g, c.x + offset.x, c.y + offset.y, ((dir + 2) % 4) as typeof dir, IN_COLOUR)
      if (linked.out.includes(dir)) drawArrow(g, c.x + offset.x, c.y + offset.y, dir, OUT_COLOUR)
    }
    if (dragging && hasWater(state, building.tile)) {
      g.lineStyle(4, 0xffffff, 0.6 + 0.3 * Math.sin(time / 160)).strokeRoundedRect(c.x - 25, c.y - 25, 50, 50, 12)
    }
    drawSign(g, state, building, c, dragging, time)
  }
}

/** What goes in (blue arrow) and what comes out (orange arrow). It bounces while something is not connected. */
function drawSign(g: G, state: BaseState, building: Building, c: Tile, dragging: boolean, time: number): void {
  const { takes, makes } = RECIPES[building.kind]
  const lacking = missing(state, building)
  // Once it is connected, the arrows on the canals say enough.
  if (!lacking && !dragging && hasWater(state, building.tile)) return
  const width = 12 + (takes.length + makes.length) * 20 + (takes.length ? 14 : 0) + (makes.length ? 14 : 0)
  const y = c.y - 34 - (lacking ? Math.abs(Math.sin(time / 260)) * 5 : 0)
  g.fillStyle(lacking === 'in' ? IN_COLOUR : lacking === 'out' ? OUT_COLOUR : INK)
  g.fillRoundedRect(c.x - width / 2 - 2, y - 11, width + 4, 22, 9)
  g.fillStyle(0xfff8e6).fillRoundedRect(c.x - width / 2, y - 9, width, 18, 7)
  let x = c.x - width / 2 + 6
  for (const kind of takes) {
    drawGoods(g, kind, x + 10, y, 0.72)
    x += 20
  }
  if (takes.length) {
    drawArrow(g, x + 6, y, 1, IN_COLOUR, 5)
    x += 14
  }
  if (makes.length) {
    drawArrow(g, x + 6, y, 1, OUT_COLOUR, 5)
    x += 14
  }
  for (const kind of makes) {
    drawGoods(g, kind, x + 10, y, 0.72)
    x += 20
  }
}

export function drawPath(g: G, path: readonly Tile[]): void {
  for (const tile of path) {
    if (machineAt(tile)) continue
    const c = centre(tile)
    g.fillStyle(0xffffff, 0.6).fillRoundedRect(c.x - 19, c.y - 19, 38, 38, 10)
    g.fillStyle(0x4fb0d3, 0.75).fillRoundedRect(c.x - 15, c.y - 15, 30, 30, 8)
  }
}

function drawTrees(g: G, c: Tile, wet: boolean, time: number): void {
  const [dark, mid, light] = wet ? [0x2f7d43, 0x46a052, 0x74c466] : [0x8d8146, 0xa39757, 0xb9ad6b]
  for (const [i, dx, dy] of [[0, -12, 0], [1, 12, -2], [2, 0, 9]] as const) {
    const x = c.x + dx
    const y = c.y + dy
    const sway = wet ? Math.sin(time / 900 + i * 2 + c.x) * 1.5 : 0
    g.fillStyle(0x7a4c28).fillRect(x - 3, y, 6, 12)
    g.fillStyle(dark).fillCircle(x + sway, y - 5, 13)
    g.fillStyle(mid).fillCircle(x + sway - 1, y - 8, 11)
    g.fillStyle(light).fillCircle(x + sway - 4, y - 12, 5)
  }
}

function drawHouse(g: G, c: Tile, wall: number, roof: number, roofLight: number): void {
  g.fillStyle(wall).fillRoundedRect(c.x - 18, c.y - 4, 36, 25, 4)
  g.fillStyle(roof).fillTriangle(c.x - 25, c.y, c.x + 25, c.y, c.x, c.y - 25)
  g.fillStyle(roofLight).fillTriangle(c.x - 17, c.y - 4, c.x + 8, c.y - 4, c.x - 1, c.y - 20)
}

function drawSawmill(g: G, c: Tile, wet: boolean, busy: boolean, time: number): void {
  drawHouse(g, c, wet ? 0xf3dcae : 0xcabf9f, wet ? 0xe07a2f : 0xa1937a, wet ? 0xf39a52 : 0xb3a68d)
  const angle = busy ? time / 120 : 0
  g.fillStyle(0x7f8b96).fillCircle(c.x, c.y + 10, 10)
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * Math.PI) / 4
    g.fillStyle(0xcfd8df).fillCircle(c.x + Math.cos(a) * 9, c.y + 10 + Math.sin(a) * 9, 2.6)
  }
  g.fillStyle(0xe7edf1).fillCircle(c.x, c.y + 10, 7)
  g.fillStyle(0xd1432f).fillCircle(c.x, c.y + 10, 2.5)
}

function drawStorage(g: G, c: Tile, state: BaseState): void {
  drawHouse(g, c, 0xf3dcae, 0xc8433a, 0xe06a5c)
  g.fillStyle(INK).fillRoundedRect(c.x - 11, c.y + 1, 22, 20, 4)
  const stacked = Math.min(3, Math.ceil((state.planks + state.logs) / 20))
  for (let i = 0; i < stacked; i++) drawGoods(g, 'plank', c.x, c.y + 16 - i * 5, 0.7)
}

/** A beaver lodge: a dome of sticks. Higher levels get a flag and a flower box. */
function drawHut(g: G, c: Tile, level: number): void {
  g.fillStyle(0x6b4526).fillEllipse(c.x, c.y + 6, TILE - 4, 34)
  g.fillStyle(0x87592f).fillEllipse(c.x, c.y + 1, TILE - 12, 29)
  g.lineStyle(3, 0xa9783f)
  for (const [x1, y1, x2, y2] of [[-17, 8, -3, -9], [-9, 12, 9, -8], [3, 10, 17, 2], [-15, -1, 4, -13]] as const) {
    g.lineBetween(c.x + x1, c.y + y1, c.x + x2, c.y + y2)
  }
  g.fillStyle(0x2d1a0e).fillEllipse(c.x, c.y + 15, 19, 19)
  if (level >= 2) {
    g.lineStyle(2, INK).lineBetween(c.x + 9, c.y - 9, c.x + 9, c.y - 28)
    g.fillStyle(0xf2b632).fillTriangle(c.x + 10, c.y - 28, c.x + 10, c.y - 17, c.x + 23, c.y - 22)
  }
  if (level >= 3) {
    for (const dx of [-16, -10, 12, 18]) g.fillStyle(0xf7a8c4).fillCircle(c.x + dx, c.y + 19, 3.5)
  }
}
