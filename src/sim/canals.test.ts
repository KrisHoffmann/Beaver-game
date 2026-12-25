import { describe, expect, it } from 'vitest'
import type { BaseState } from './base'
import { completePath, dragPath, drawCanal } from './canals'
import { play, t, village } from './testkit'
import { missing } from './status'

const drag = (state: BaseState, ...points: ReturnType<typeof t>[]) => {
  const path = points.reduce<ReturnType<typeof t>[]>((p, at) => (p.length ? dragPath(state, p, at) : [at]), [])
  return drawCanal(state, completePath(state, path))
}
const mill = (state: BaseState) => state.buildings.find((b) => b.kind === 'sawmill')!

describe('dragging from building to building', () => {
  it('connects buildings that touch each other, and planks arrive', () => {
    // The barn stands at 21,14 and is 2 wide; the sawmill and nursery are pressed against it.
    const start = village({ log: 5 }, [['sawmill', 19, 14], ['nursery', 19, 16]])
    const one = drag(start, t(19, 16), t(19, 15))
    expect(missing(one, mill(one))).toBe('out')
    const two = drag(one, t(20, 15), t(21, 15))
    expect(missing(two, mill(two))).toBeNull()
    expect(play({ ...two, beavers: [] }, 90).stock.plank).toBeGreaterThan(0)
  })
  it('keeps the line that was drawn when it gets there by itself', () => {
    const start = village({}, [['sawmill', 14, 14]])
    const path = dragPath(start, dragPath(start, [t(15, 14)], t(18, 16)), t(21, 15))
    expect(path).toContainEqual(t(18, 16))
  })
  it('leaves other canals alone', () => {
    const start = village({}, [['sawmill', 19, 14], ['nursery', 19, 16]])
    const one = drag(start, t(19, 16), t(19, 15))
    const two = drag(one, t(20, 15), t(21, 15))
    one.canals.forEach((c, i) => c && expect(two.canals[i]!.dir).toBe(c.dir))
  })
})
