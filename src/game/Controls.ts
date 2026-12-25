import type { CameraRig } from '../world/CameraRig'

export interface Screen {
  x: number
  y: number
}
/** A press of the mouse button, with or without shift. */
export interface Click {
  shift: boolean
}
/** What the game does with a single finger. */
export interface Gestures {
  /** Return true to use this drag for the current tool instead of moving the camera. */
  begin(at: Screen): boolean
  drag(at: Screen): void
  end(): void
  /** A second finger came down: forget the drag. */
  cancel(): void
  /** `mouse` is left out for a finger. */
  tap(at: Screen, mouse?: Click): void
  /** The mouse moves without a button pressed. */
  hover(at: Screen): void
}

const TAP_DISTANCE = 9
/** Looking around with the keyboard: arrows or WASD. */
const KEYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
}

/** Turns touches, mouse and wheel into camera movement, taps and drags. */
export class Controls {
  private readonly fingers = new Map<number, Screen>()
  private start: Screen = { x: 0, y: 0 }
  private moved = false
  private drawing = false
  private looking = false
  private readonly keys = new Set<string>()
  private lastMove = 0
  private velocity = { x: 0, z: 0 }

  constructor(private readonly area: HTMLElement, private readonly rig: CameraRig, private readonly gestures: Gestures) {
    area.addEventListener('pointerdown', (e) => this.down(e))
    area.addEventListener('pointermove', (e) => this.move(e))
    area.addEventListener('pointerup', (e) => this.up(e, true))
    area.addEventListener('pointercancel', (e) => this.up(e, false))
    area.addEventListener('wheel', (e) => {
      e.preventDefault()
      rig.zoomBy(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.003), this.point(e))
    }, { passive: false })
    area.addEventListener('contextmenu', (e) => e.preventDefault())
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return
      if (KEYS[e.code]) this.keys.add(e.code)
      if (e.key === '+' || e.key === '=') rig.zoomBy(0.85)
      if (e.key === '-') rig.zoomBy(1.18)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.keys.clear())
  }

  /** While drawing near the edge of the screen, the camera moves along. */
  update(seconds: number): void {
    for (const key of this.keys) this.rig.moveBy(KEYS[key]![0] * seconds * 14, KEYS[key]![1] * seconds * 14)
    const finger = this.drawing && this.moved ? [...this.fingers.values()][0] : undefined
    if (!finger) return
    const { width, height } = this.area.getBoundingClientRect()
    const push = (at: number, size: number, low: number, high: number) => (at < low ? -1 : at > size - high ? 1 : 0)
    const [dx, dz] = [push(finger.x, width, 34, 34), push(finger.y, height, 90, 110)]
    if (!dx && !dz) return
    this.rig.moveBy(dx * seconds * 7, dz * seconds * 7)
    this.gestures.drag(finger)
  }

  private point(e: MouseEvent): Screen {
    const { left, top } = this.area.getBoundingClientRect()
    return { x: e.clientX - left, y: e.clientY - top }
  }

  private down(e: PointerEvent): void {
    this.area.setPointerCapture(e.pointerId)
    const at = this.point(e)
    this.fingers.set(e.pointerId, at)
    this.rig.fling(0, 0)
    if (this.fingers.size > 1) {
      if (this.drawing) this.gestures.cancel()
      this.drawing = false
      this.moved = true
      return
    }
    this.start = at
    this.moved = false
    this.velocity = { x: 0, z: 0 }
    // The right or middle mouse button always looks around, whatever tool is in use.
    this.drawing = e.button === 0 && this.gestures.begin(at)
    this.looking = e.button !== 0
  }

  private move(e: PointerEvent): void {
    const before = this.fingers.get(e.pointerId)
    if (!before) {
      if (e.pointerType === 'mouse') this.gestures.hover(this.point(e))
      return
    }
    const at = this.point(e)
    if (this.fingers.size > 1) return this.pinch(e.pointerId, before, at)
    if (!this.moved && Math.hypot(at.x - this.start.x, at.y - this.start.y) < TAP_DISTANCE) return
    const from = this.moved ? before : this.start
    this.moved = true
    this.fingers.set(e.pointerId, at)
    if (this.drawing) return this.gestures.drag(at)
    const [a, b] = [this.rig.ground(from.x, from.y), this.rig.ground(at.x, at.y)]
    if (!a || !b) return
    this.rig.moveBy(a.x - b.x, a.z - b.z)
    const seconds = Math.max(0.008, (e.timeStamp - this.lastMove) / 1000)
    this.lastMove = e.timeStamp
    this.velocity = { x: this.velocity.x * 0.6 + ((a.x - b.x) / seconds) * 0.4, z: this.velocity.z * 0.6 + ((a.z - b.z) / seconds) * 0.4 }
  }

  private pinch(id: number, before: Screen, at: Screen): void {
    const other = [...this.fingers].find(([key]) => key !== id)![1]
    const middle = (p: Screen): Screen => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 })
    const [from, to] = [middle(before), middle(at)]
    const [a, b] = [this.rig.ground(from.x, from.y), this.rig.ground(to.x, to.y)]
    if (a && b) this.rig.moveBy(a.x - b.x, a.z - b.z)
    const spread = (p: Screen) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y))
    this.rig.zoomBy(spread(before) / spread(at), to)
    this.fingers.set(id, at)
  }

  private up(e: PointerEvent, complete: boolean): void {
    if (!this.fingers.delete(e.pointerId) || this.fingers.size > 0) return
    if (!complete) this.gestures.cancel()
    else if (!this.moved && this.looking) this.gestures.cancel()
    else if (!this.moved) {
      this.gestures.tap(this.start, e.pointerType === 'mouse' ? { shift: e.shiftKey } : undefined)
      this.gestures.cancel()
    } else if (this.drawing) this.gestures.end()
    else if (e.timeStamp - this.lastMove < 60) this.rig.fling(this.velocity.x, this.velocity.z)
    this.drawing = false
  }
}
