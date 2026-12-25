import { frontsOf } from '../sim/fronts'
import { foxesKnow } from '../sim/raid'
import { hasWater, type BaseState } from '../sim/base'
import { BARRIERS, BUILDINGS, type BuildingKind } from '../sim/catalog'
import { LANDS, type PlaceId } from '../sim/lands'
import { COLS, DAM_LEFT, DAM_RIGHT, DAM_ROW, ROWS, tileAt, tileIndex } from '../sim/map'

const SCALE = 6
const COLOURS: Record<BuildingKind, string> = {
  lodge: '#d9583f', barn: '#e0a63c', sawmill: '#c98d54', nursery: '#3f7a34', berries: '#7a55c0', kitchen: '#3f8f88', tower: '#dcd6c6', hive: '#e6bb5c', catapult: '#dcd6c6', beacon: '#ffb04a', holt: '#6a4a37',
  burrow: '#d9583f', stable: '#d9583f', den: '#d9583f', guild: '#e8c65a', walrus: '#8a6a5c',
  workshop: '#d2b07c', smithy: '#767d84', wheelwright: '#a9673a', dock: '#9fd0dc',
}
const LAND: Record<PlaceId, { hills: string; wet: string; dry: string; tree: string }> = {
  valley: { hills: '#3d5c38', wet: '#76994a', dry: '#a89a5e', tree: '#45682f' },
  cave: { hills: '#26242c', wet: '#5f7358', dry: '#766c60', tree: '#a8452f' },
  snow: { hills: '#a9bcc6', wet: '#eef4f5', dry: '#bccad1', tree: '#5b7d6a' },
}
const ORE = { stone: '#b3aea4', iron: '#c07a52', gold: '#ffc23c', crystal: '#7fdce4' }

/** The whole valley at a glance. Touch it to go somewhere. */
export class MiniMap {
  private readonly land = document.createElement('canvas')
  private drawnAt = -1

  constructor(private readonly canvas: HTMLCanvasElement, goTo: (x: number, z: number) => void) {
    canvas.width = this.land.width = COLS * SCALE
    canvas.height = this.land.height = ROWS * SCALE
    const go = (e: PointerEvent) => {
      const { left, top, width, height } = canvas.getBoundingClientRect()
      goTo(((e.clientX - left) / width) * COLS, ((e.clientY - top) / height) * ROWS)
    }
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId)
      go(e)
    })
    canvas.addEventListener('pointermove', (e) => canvas.hasPointerCapture(e.pointerId) && go(e))
  }

  update(state: BaseState, corners: { x: number; z: number }[], time: number): void {
    if (time - this.drawnAt > 0.4 || this.drawnAt < 0) {
      this.drawnAt = time
      this.drawLand(state)
    }
    const g = this.canvas.getContext('2d')!
    g.drawImage(this.land, 0, 0)
    g.strokeStyle = '#fff6dc'
    g.lineWidth = 5
    g.beginPath()
    corners.forEach(({ x, z }, i) => g[i ? 'lineTo' : 'moveTo'](x * SCALE, z * SCALE))
    g.closePath()
    g.stroke()
  }

  private drawLand(state: BaseState): void {
    const g = this.land.getContext('2d')!
    const box = (x: number, y: number, w: number, h: number, colour: string) => {
      g.fillStyle = colour
      g.fillRect(x * SCALE, y * SCALE, w * SCALE, h * SCALE)
    }
    const land = LAND[state.place]
    box(0, 0, COLS, DAM_ROW + 1, land.hills)
    for (let y = DAM_ROW + 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const rock = state.rock[tileIndex({ x, y })]
      box(x, y, 1, 1, rock === 2 ? '#c9a24a' : rock ? '#3d3a45' : hasWater(state, { x, y }) ? land.wet : land.dry)
    }
    box(DAM_LEFT, 0, DAM_RIGHT - DAM_LEFT + 1, DAM_ROW, '#3f8fa3')
    box(DAM_LEFT, DAM_ROW, DAM_RIGHT - DAM_LEFT + 1, 1, '#7a5232')
    for (const { x, y, kind } of state.trees) box(x, y, 1, 1, kind === 'herb' ? '#a98ad8' : land.tree)
    for (const { x, y, good } of LANDS[state.place].deposits) box(x, y, 1, 1, ORE[good])
    state.decor.forEach((d, i) => d === 'path' && box(tileAt(i).x, tileAt(i).y, 1, 1, '#c4bda9'))
    state.decor.forEach((d, i) => d && BARRIERS[d] && box(tileAt(i).x, tileAt(i).y, 1, 1, d === 'fence' ? '#6b4b31' : '#dcd6c6'))
    state.canals.forEach((c, i) => c && box(tileAt(i).x, tileAt(i).y, 1, 1, '#5cb4cc'))
    for (const { kind, x, y } of state.buildings) {
      const { size } = BUILDINGS[kind]
      box(x - 0.2, y - 0.2, size + 0.4, size + 0.4, '#2b211a')
      box(x, y, size, size, COLOURS[kind])
    }
    for (const { x } of state.leaks) box(x - 0.5, DAM_ROW - 0.5, 2, 2, '#ff5a3c')
    // Tracks: where raiders will come from next.
    if (foxesKnow(state)) for (const { at } of frontsOf(state)) box(Math.max(0, Math.min(COLS - 3, at.x - 1)), Math.min(ROWS - 3, at.y - 1), 3, 3, '#f08a24')
    for (const f of state.raid?.foxes ?? []) box(f.x - 0.5, f.y - 0.5, 2, 2, '#ff5a3c')
    for (const b of state.beavers) box(b.x, b.y, 1, 1, '#fff6dc')
  }
}
