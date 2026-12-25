import type * as Phaser from 'phaser'
import type { ArtName } from '../art'
import { hasWater, isActive, otterHere, type BaseState, type Building } from '../sim/base'
import { DIRS, machineAt, type Tile } from '../sim/map'
import { RECIPES, connections, missing } from '../sim/status'
import type { Effects } from './Effects'
import { displayWidth } from './textures'
import { TILE, centre, edge } from './view'

const IN = 0x2f86e0
const OUT = 0xf5862a

interface Look {
  image: Phaser.GameObjects.Image
  blade: Phaser.GameObjects.Image | null
  wish: Phaser.GameObjects.Image
  lastOutput: number
}

function pictureFor(state: BaseState, { kind, tile }: Building): ArtName {
  const wet = hasWater(state, tile)
  switch (kind) {
    case 'trees': return wet ? 'trees' : 'treesDry'
    case 'berries': return wet ? 'berries' : 'berriesDry'
    case 'sawmill': return wet ? 'sawmill' : 'sawmillDry'
    case 'storage': return 'storage'
    case 'otter': return otterHere(state) ? 'holt' : 'holtEmpty'
    case 'kitchen': return state.kitchen.built ? 'kitchen' : 'kitchenSite'
    case 'hut': return (['hut1', 'hut2', 'hut3'] as const)[state.hutLevel - 1] ?? 'hut3'
  }
}

/** All buildings, plus the bubbles and arrows that explain what goes in and out. */
export class Buildings {
  private readonly looks: Look[]
  private readonly signs: Phaser.GameObjects.Graphics
  private nextSmoke = 0

  constructor(
    scene: Phaser.Scene,
    private readonly effects: Effects,
    state: BaseState,
  ) {
    this.signs = scene.add.graphics().setDepth(700)
    this.looks = state.buildings.map((building) => {
      const c = centre(building.tile)
      const foot = (building.tile.y + 1) * TILE + 1
      const name = pictureFor(state, building)
      const image = scene.add.image(c.x, foot, name).setOrigin(0.5, 124 / 132).setDepth(foot - 2)
      image.setScale(displayWidth(name) / image.width)
      const blade = building.kind === 'sawmill' ? effects.picture('sawBlade', c.x, foot - 13, foot - 1, 25) : null
      const wish = effects.picture('log', c.x, 0, 710, 23).setVisible(false)
      return { image, blade, wish, lastOutput: building.output }
    })
  }

  touch(state: BaseState, tile: Tile): void {
    const index = state.buildings.findIndex((b) => b.tile.x === tile.x && b.tile.y === tile.y)
    if (this.looks[index]) this.effects.bounce(this.looks[index].image, 0.13)
  }

  update(state: BaseState, dragging: boolean, time: number): void {
    const g = this.signs.clear()
    state.buildings.forEach((building, i) => {
      const look = this.looks[i]!
      const c = centre(building.tile)
      const name = pictureFor(state, building)
      if (look.image.texture.key !== name) {
        look.image.setTexture(name)
        this.effects.bounce(look.image, 0.25)
        this.effects.burst(c.x, c.y, [0xffffff, 0xffe066, 0xb4e07b], 12, 44)
      }
      if (building.output > look.lastOutput) this.effects.bounce(look.image, 0.05)
      look.lastOutput = building.output

      const wet = hasWater(state, building.tile)
      if (building.kind === 'trees' && wet) look.image.setRotation(Math.sin(time / 1100 + c.x) * 0.018)
      look.blade?.setVisible(wet)
      if (look.blade && building.input > 0 && building.output < 3) look.blade.rotation = time / 110
      this.drawBubble(g, state, building, look, time)
      this.drawConnections(g, state, building, time)
      if (dragging && isActive(state, building) && machineAt(building.tile)) {
        const pulse = Math.sin(time / 170)
        g.lineStyle(4, 0xffffff, 0.65 + pulse * 0.25).strokeRoundedRect(c.x - 27 - pulse, c.y - 27 - pulse, 54 + pulse * 2, 54 + pulse * 2, 15)
      }
      if (building.kind === 'kitchen' && state.kitchen.cooking && time > this.nextSmoke) {
        this.nextSmoke = time + 380
        this.effects.smoke(c.x + 18, c.y - 42)
      }
    })
  }

  /** A thought bubble: the good a building waits for, or a finished one with nowhere to go. */
  private drawBubble(g: Phaser.GameObjects.Graphics, state: BaseState, building: Building, look: Look, time: number) {
    const lacks = missing(state, building)
    const recipe = RECIPES[building.kind]
    const dish = building.kind === 'kitchen' ? state.kitchen.ready : null
    const good = dish ?? (lacks === 'in' ? recipe.takes[building.kind === 'storage' ? 1 : 0] : lacks === 'out' ? recipe.makes[0] : undefined)
    look.wish.setVisible(good !== undefined)
    if (!good) return

    const c = centre(building.tile)
    const y = c.y - 56 + Math.sin(time / 260 + c.x) * 3
    const colour = dish ? 0xff5f7a : lacks === 'in' ? IN : OUT
    g.fillStyle(colour).fillCircle(c.x, y, 19).fillTriangle(c.x - 8, y + 15, c.x + 8, y + 15, c.x, y + 27)
    g.fillStyle(0xfffaf0).fillCircle(c.x, y, 15.5)
    if (!dish) {
      // Down = bring this here, up = take this away.
      const [bx, by, s] = [c.x + 15, y - 12, lacks === 'in' ? 1 : -1]
      g.fillStyle(0xffffff).fillCircle(bx, by, 9.5)
      g.fillStyle(colour).fillCircle(bx, by, 7.8)
      g.fillStyle(0xffffff).fillTriangle(bx - 4, by - s, bx + 4, by - s, bx, by + 4 * s).fillRect(bx - 1.3, by - 4, 2.6, 6)
    }
    look.wish.setPosition(c.x, y).setTexture(good)
  }

  private drawConnections(g: Phaser.GameObjects.Graphics, state: BaseState, building: Building, time: number) {
    const linked = connections(state, building)
    for (const dir of DIRS) {
      const inward = linked.in.includes(dir)
      if (!inward && !linked.out.includes(dir)) continue
      const at = edge(building.tile, dir)
      const angle = ((dir - 1) * Math.PI) / 2 + (inward ? Math.PI : 0)
      const nudge = Math.sin(time / 220) * 1.6
      const point = (along: number, across: number): [number, number] => [
        at.x + Math.cos(angle) * (along + nudge) - Math.sin(angle) * across,
        at.y + Math.sin(angle) * (along + nudge) + Math.cos(angle) * across,
      ]
      const arrow = (s: number) => g.fillTriangle(...point(s, 0), ...point(-s * 0.75, -s), ...point(-s * 0.75, s))
      g.fillStyle(0xffffff)
      arrow(9.5)
      g.fillStyle(inward ? IN : OUT)
      arrow(6.2)
    }
  }
}
