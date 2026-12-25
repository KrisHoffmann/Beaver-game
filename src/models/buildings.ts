import type { BuildingKind, DecorKind } from '../sim/catalog'
import { C } from './palette'
import { banner, barrel, chimney, door, logPile, logWalls, pane, roof, stoneWalls, timberWalls } from './parts'
import { Vox } from './voxel'

/** Blocks per tile. A building of 2 x 2 tiles therefore has a floor of 20 x 20 blocks. */
export const TILE_BLOCKS = 10

const THATCH: [number, number] = [C.thatch, C.thatchDark]
const RED: [number, number] = [C.roof, C.roofDark]
const SLATE: [number, number] = [C.slate, C.slateDark]

function lodge(level: number): Vox {
  const v = new Vox()
  if (level === 1) {
    // A modest hut of logs and reeds
    v.box(3, 0, 4, 14, 1, 12, C.dirt)
    logWalls(v, 4, 1, 5, 12, 6, 9)
    roof(v, 2, 7, 3, 16, 13, THATCH)
    door(v, 8, 1, 14, 5)
    logPile(v, 0, 0, 13, 3)
    return v
  }
  stoneWalls(v, 2, 0, 3, 16, 2, 13)
  if (level === 2) {
    logWalls(v, 3, 2, 4, 14, 6, 11)
    roof(v, 1, 8, 2, 18, 15, THATCH)
    pane(v, 5, 4, 14)
  } else if (level === 3) {
    logWalls(v, 3, 2, 4, 14, 7, 11)
    roof(v, 1, 9, 2, 18, 15, RED)
    pane(v, 5, 5, 14)
    pane(v, 16, 5, 8, 'side')
    chimney(v, 4, 9, 5, 10)
  } else {
    stoneWalls(v, 3, 2, 4, 14, 5, 11)
    timberWalls(v, 2, 7, 3, 16, 6, 13)
    roof(v, 0, 13, 1, 20, 17, level === 4 ? RED : SLATE)
    pane(v, 5, 9, 15)
    pane(v, 13, 9, 15)
    pane(v, 17, 9, 8, 'side')
    pane(v, 5, 4, 14)
    chimney(v, 3, 13, 4, 11)
  }
  door(v, 10, level > 3 ? 1 : 2, 14, 5)
  v.box(9, 0, 15, 5, 1, 3, C.stoneLight)
  if (level >= 3) barrel(v, 16, 0, 16)
  if (level === 5) {
    // A watchtower with a banner marks a proud family
    stoneWalls(v, 14, 0, 0, 6, 19, 6)
    v.box(13, 19, -1, 8, 1, 8, C.bark)
    roof(v, 13, 20, -1, 8, 8, SLATE, 'z')
    pane(v, 16, 15, 5)
    pane(v, 19, 15, 2, 'side')
    banner(v, 16, 23, 2, 9, C.red)
    banner(v, 1, 6, 16, 9, C.red)
  }
  return v
}

function barn(level: number): Vox {
  const v = new Vox()
  const h = 6 + level
  stoneWalls(v, 1, 0, 2, 18, 1, 16)
  if (level === 1) logWalls(v, 2, 1, 3, 16, h, 14)
  else {
    v.box(2, 1, 3, 16, h, 14, 0x86432f, 0.07)
    for (const x of [2, 7, 12, 17]) v.box(x, 1, 16, 1, h, 1, C.plaster)
    v.box(2, h, 16, 16, 1, 1, C.plaster)
  }
  roof(v, 0, h + 1, 1, 20, 18, level === 1 ? THATCH : level === 2 ? [C.wood, C.bark] : SLATE, 'z')
  // Wide doors showing crates inside
  v.box(6, 1, 16, 8, 6, 1, C.bark).box(7, 1, 16, 6, 5, 1, C.dark, 0)
  v.box(8, 1, 16, 2, 2, 1, C.plank).box(10, 1, 16, 2, 3, 1, C.pale)
  v.box(8, h + 3, 18, 4, 3, 1, C.bark).box(9, h + 3, 18, 2, 2, 1, C.dark, 0)
  barrel(v, 16, 0, 17)
  if (level >= 2) barrel(v, 1, 0, 17)
  if (level === 3) banner(v, 9, h + 9, 9, 8, C.blue)
  return v
}

function sawmill(level: number): Vox {
  const v = new Vox()
  v.box(1, 0, 2, 18, 1, 16, C.dirt)
  for (const x of [2, 16]) for (const z of [3, 15]) v.box(x, 1, z, 2, 8, 2, level > 1 ? C.stone : C.bark)
  v.box(2, 1, 3, 16, 7, 1, C.wood)
  roof(v, 0, 9, 1, 20, 18, level === 1 ? THATCH : level === 2 ? RED : SLATE)
  // Saw table and stock
  v.box(5, 1, 10, 11, 3, 4, C.plank).box(6, 4, 11, 7, 2, 2, C.bark).box(12, 4, 11, 1, 2, 2, C.pale)
  logPile(v, 3, 1, 4, 6)
  for (let i = 0; i < level + 1; i++) v.box(12, 1 + i, 5, 5, 1, 3, i % 2 ? C.pale : C.plank)
  if (level === 3) chimney(v, 15, 9, 3, 12)
  return v
}

function sapling(v: Vox, x: number, z: number, size: number): void {
  v.box(x, 1, z, 1, 2 + size, 1, C.bark)
  v.blob(x + 0.5, 4 + size * 1.5, z + 0.5, 1.6 + size * 0.7, 2 + size, 1.6 + size * 0.7, C.leaf)
}
function plot(v: Vox, level: number): void {
  v.box(0, 0, 0, 10, 1, 10, C.dirtDark, 0.1)
  const edge = level > 1 ? C.stone : C.bark
  v.box(0, 0, 0, 10, 2, 1, edge).box(0, 0, 9, 10, 2, 1, edge).box(0, 0, 0, 1, 2, 10, edge).box(9, 0, 0, 1, 2, 10, edge)
}
function nursery(level: number): Vox {
  const v = new Vox()
  plot(v, level)
  sapling(v, 2, 3, level)
  sapling(v, 7, 2, level + 1)
  sapling(v, 5, 7, level)
  return v
}
function berries(level: number): Vox {
  const v = new Vox()
  plot(v, level)
  for (const [x, z] of [[3, 3], [7, 4], [4, 7]] as const) {
    v.blob(x, 3 + level * 0.4, z, 2.6, 2 + level * 0.5, 2.3, C.leaf)
    for (let i = 0; i < 3 + level * 2; i++) {
      const [bx, by, bz] = [x - 2 + ((i * 7) % 5), 3 + (i % 3), z + (i % 2 ? 2 : -1 + (i % 3))]
      if (v.has(bx, by, bz) || v.has(bx, by, bz - 1)) v.set(bx, by, bz, 0x7a55c0, 0.08)
    }
  }
  return v
}

function kitchen(level: number): Vox {
  const v = new Vox()
  stoneWalls(v, 2, 0, 3, 15, 8, 12)
  if (level > 1) timberWalls(v, 2, 4, 3, 15, 5, 12)
  roof(v, 0, 8 + (level > 1 ? 1 : 0), 1, 19, 15, level === 3 ? SLATE : [C.teal, 0x335b58])
  chimney(v, 13, 6, 3, 13)
  door(v, 11, 1, 14, 5)
  // Serving hatch with a striped awning
  v.box(4, 3, 14, 5, 3, 1, C.glow, 0.03)
  for (let i = 0; i < 7; i++) v.box(3 + i, 6, 15, 1, 1, 3, i % 2 ? C.cream : C.red, 0.04)
  v.box(3, 2, 15, 7, 1, 2, C.plank).box(5, 3, 15, 2, 1, 1, C.pale)
  barrel(v, 16, 0, 15)
  if (level >= 2) barrel(v, 0, 0, 15)
  if (level === 3) banner(v, 17, 6, 14, 9, C.teal)
  return v
}

function holt(): Vox {
  const v = new Vox()
  v.blob(5, 0, 4.5, 5.6, 7, 5, [C.dirt, C.moss, C.grass, C.grass], 0.15)
  v.cut(-2, -9, -2, 16, 9, 16)
  v.box(3, 0, 8, 5, 5, 1, C.stone).box(4, 0, 8, 3, 4, 1, C.dark, 0).box(4, 0, 9, 3, 1, 2, C.plank)
  v.box(0, 0, 8, 1, 6, 1, C.moss).box(9, 0, 8, 1, 7, 1, C.moss).box(9, 5, 8, 1, 2, 1, C.bark)
  return v
}

function tower(level: number): Vox {
  const v = new Vox()
  const h = 14 + level * 3
  if (level === 1) {
    for (const x of [1, 7]) for (const z of [1, 7]) v.box(x, 0, z, 2, h, 2, C.bark)
    v.box(1, 6, 7, 8, 1, 1, C.wood).box(7, 9, 1, 1, 1, 8, C.wood)
  } else {
    stoneWalls(v, 1, 0, 1, 8, h, 8)
    pane(v, 4, 8, 8)
  }
  for (let i = 1; i < h; i += 2) v.box(3, i, 9, 3, 1, 1, C.plank)
  // Platform with a parapet and a pile of stones to throw
  v.box(-1, h, -1, 12, 1, 12, C.plank)
  const rail = level === 3 ? C.stone : C.wood
  v.box(-1, h + 1, 10, 12, 2, 1, rail).box(-1, h + 1, -1, 1, 2, 12, rail).box(10, h + 1, -1, 1, 2, 12, rail)
  v.box(6, h + 1, 6, 3, 2, 3, C.stoneLight).box(1, h + 1, 6, 2, 2, 2, C.glow, 0)
  for (const x of [0, 9]) for (const z of [0, 9]) v.box(x, h + 1, z, 1, 6, 1, C.bark)
  roof(v, -2, h + 7, -2, 14, 14, level === 1 ? THATCH : level === 2 ? RED : SLATE, 'z')
  if (level === 3) banner(v, 5, h + 12, 5, 8, C.red)
  return v
}

export function buildingModel(kind: BuildingKind, level: number): Vox {
  switch (kind) {
    case 'lodge': return lodge(level)
    case 'barn': return barn(level)
    case 'sawmill': return sawmill(level)
    case 'nursery': return nursery(level)
    case 'berries': return berries(level)
    case 'kitchen': return kitchen(level)
    case 'tower': return tower(level)
    case 'holt': return holt()
  }
}

/** `links` says on which sides (0 up, 1 right, 2 down, 3 left) a barrier continues, as bits. */
export function decorModel(kind: DecorKind, links = 0): Vox {
  const v = new Vox()
  if (kind === 'fence' || kind === 'wall' || kind === 'gate') return barrier(v, kind, links || 0b1010)
  if (kind === 'path') {
    for (const [x, z, w, d] of [[0, 0, 4, 3], [5, 0, 5, 4], [0, 4, 3, 5], [4, 5, 6, 2], [4, 8, 3, 2], [8, 8, 2, 2]] as const) v.box(x, 0, z, w, 1, d, x % 2 ? C.stoneLight : C.stone)
  } else if (kind === 'lantern') {
    stoneWalls(v, 3, 0, 3, 4, 1, 4)
    v.box(4, 1, 4, 2, 7, 2, C.bark).box(3, 8, 3, 4, 1, 4, C.iron).box(4, 9, 4, 2, 3, 2, C.glow, 0).box(3, 12, 3, 4, 1, 4, C.iron)
  } else {
    v.box(1, 0, 1, 8, 1, 8, C.dirtDark, 0.1)
    for (const [i, [x, z]] of ([[2, 2], [6, 3], [4, 5], [2, 7], [7, 7]] as const).entries()) {
      v.box(x, 1, z, 1, 2, 1, C.moss).box(x - 1, 2, z, 3, 1, 1, [C.red, C.cream, C.gold][i % 3]!).box(x, 2, z - 1, 1, 1, 3, [C.red, C.cream, C.gold][i % 3]!).set(x, 3, z, C.gold, 0)
    }
  }
  return v
}

function barrier(v: Vox, kind: 'fence' | 'wall' | 'gate', links: number): Vox {
  const on = (side: number) => (links & (1 << side)) !== 0
  if (kind === 'gate') {
    // The doors stand across the way that people walk
    const upright = (on(0) || on(2)) && !on(1) && !on(3)
    const put = (x: number, y: number, z: number, w: number, h: number, d: number, colour: number) => (upright ? v.box(z, y, x, d, h, w, colour) : v.box(x, y, z, w, h, d, colour))
    put(0, 0, 3, 2, 13, 4, C.stone)
    put(8, 0, 3, 2, 13, 4, C.stone)
    put(0, 13, 3, 10, 2, 4, C.bark)
    put(2, 0, 4, 3, 9, 2, C.wood)
    put(5, 0, 4, 3, 9, 2, C.plank)
    put(2, 5, 4, 6, 1, 2, C.iron)
    put(4, 15, 4, 2, 2, 2, C.glow)
    return v
  }
  const arms = [[4, 0, 2, 5], [5, 4, 5, 2], [4, 5, 2, 5], [0, 4, 5, 2]] as const
  arms.forEach(([x, z, w, d], side) => {
    if (!on(side)) return
    const across = side % 2 === 0
    if (kind === 'fence') v.box(x + (across ? 0 : 0), 2, z, across ? 1 : w, 1, across ? d : 1, C.plank).box(x, 5, z, across ? 1 : w, 1, across ? d : 1, C.plank)
    else {
      stoneWalls(v, across ? 2 : x, 0, across ? z : 2, across ? 6 : w, 9, across ? d : 6)
      const at = side === 0 || side === 3 ? 0 : 7
      stoneWalls(v, across ? 2 : at, 9, across ? at : 2, across ? 6 : 3, 2, across ? 3 : 6)
    }
  })
  if (kind === 'fence') v.box(3, 0, 3, 3, 7, 3, C.wood).box(4, 7, 4, 1, 1, 1, C.pale)
  else stoneWalls(v, 2, 0, 2, 6, 10, 6)
  return v
}

export function sawBlade(): Vox {
  const v = new Vox()
  for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) {
    const r = Math.hypot(x, y)
    if (r < 3.6 || (r < 4.5 && (x + y) % 2 === 0)) v.set(x, y, 0, r < 1.2 ? C.red : C.ironLight, 0.04)
  }
  return v
}
