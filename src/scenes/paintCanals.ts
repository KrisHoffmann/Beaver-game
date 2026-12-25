import { hasWater, type BaseState, type Canal } from '../sim/base'
import { DIRS, canDig, neighbour, opposite, tileAt, tileIndex, type Dir, type Tile } from '../sim/map'
import type { Ctx } from './paintTerrain'
import { TILE, centre, edge } from './view'

/** Sides where water flows into a canal tile. */
export function inflows(state: BaseState, tile: Tile, canal: Canal): Dir[] {
  return DIRS.filter((dir) => {
    if (canal.inlets.includes(dir)) return true
    const next = neighbour(tile, dir)
    return canDig(next) && state.canals[tileIndex(next)]?.dir === opposite(dir)
  })
}

/** Paint all canals layer by layer, so bends and junctions melt together. */
export function paintCanals(ctx: Ctx, state: BaseState): void {
  const canals = state.canals.flatMap((canal, i) => (canal ? [{ canal, tile: tileAt(i) }] : []))
  const layers: [width: number, wet: string, dry: string][] = [
    [43, 'rgba(60,110,40,.28)', 'rgba(130,105,50,.28)'],
    [38, '#7a5230', '#8b6a40'],
    [33, '#e3c48b', '#d8bd84'],
    [28, '#2a7fa3', '#a98a55'],
    [24, '#4fbfdc', '#c2a56d'],
  ]
  for (const [layer, [width, wet, dry]] of layers.entries()) {
    ctx.lineWidth = width
    ctx.lineJoin = 'round'
    for (const { canal, tile } of canals) {
      ctx.strokeStyle = hasWater(state, tile) ? wet : dry
      // The brightest layer sits a little lower, which leaves a shadow under the upper bank.
      const drop = layer === 4 ? 2 : 0
      const c = centre(tile)
      // Reach slightly past the tile, so no seam shows between neighbours.
      const reachTo = (dir: Dir) => {
        const e = edge(tile, dir)
        return { x: e.x + (e.x - c.x) * 0.04, y: e.y + (e.y - c.y) * 0.04 }
      }
      const to = reachTo(canal.dir)
      const sides = inflows(state, tile, canal)
      for (const from of sides.length ? sides : [null]) {
        ctx.lineCap = sides.length ? 'butt' : 'round'
        ctx.beginPath()
        if (from === null) ctx.moveTo(c.x, c.y + drop)
        else {
          const start = reachTo(from)
          ctx.moveTo(start.x, start.y + drop)
        }
        ctx.quadraticCurveTo(c.x, c.y + drop, to.x, to.y + drop)
        ctx.stroke()
      }
      // An open end gets a rounded tip.
      const next = neighbour(tile, canal.dir)
      if (canDig(next) && !state.canals[tileIndex(next)]) {
        ctx.fillStyle = ctx.strokeStyle
        ctx.beginPath()
        ctx.arc(to.x, to.y + drop, width / 2, 0, 7)
        ctx.fill()
      }
    }
  }
}

/** Dotted grid that shows where canals can go while digging. */
export function paintGrid(ctx: Ctx): void {
  ctx.strokeStyle = 'rgba(255,255,255,.5)'
  ctx.lineWidth = 2
  ctx.setLineDash([5, 7])
  for (let i = 0; i < 8 * 13; i++) {
    const tile = tileAt(i)
    if (!canDig(tile)) continue
    ctx.beginPath()
    ctx.roundRect(tile.x * TILE + 4, tile.y * TILE + 4, TILE - 8, TILE - 8, 10)
    ctx.stroke()
  }
  ctx.setLineDash([])
}
