import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { COLS, ROWS } from '../sim/map'
import type { Window } from './Nature'
import type { Spot } from './view'

const TILT = 0.74
const NEAREST = 20
const FARTHEST = 60
const GROUND = new Plane(new Vector3(0, 1, 0), 0)

/** Looks down at an angle, like in the classic village builders. Pans and zooms, never turns. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(27, 1, 4, 180)
  readonly target = new Vector3(20, 0, 14.2)
  private goal: Vector3 | null = null
  private readonly speed = new Vector2()
  private distance = 38
  private shaking = 0
  private readonly ray = new Raycaster()
  private size = { width: 1, height: 1 }

  resize(width: number, height: number): void {
    this.size = { width, height }
    this.camera.aspect = width / height
    // A wide screen shows more to the sides; a tall one more to the top and bottom.
    this.camera.fov = width > height ? 22 : 27
    this.camera.updateProjectionMatrix()
    this.place()
  }

  zoomBy(factor: number, at?: { x: number; y: number }): void {
    const before = at && this.ground(at.x, at.y)
    this.distance = Math.min(FARTHEST, Math.max(NEAREST, this.distance * factor))
    this.place()
    const after = at && this.ground(at.x, at.y)
    // Keep the point between the fingers in place.
    if (before && after) this.moveBy(before.x - after.x, before.z - after.z)
  }

  moveBy(dx: number, dz: number): void {
    this.goal = null
    this.target.x += dx
    this.target.z += dz
    this.place()
  }

  /** Glide on after a flick. In tiles per second. */
  fling(x: number, z: number): void {
    this.speed.set(x, z).clampLength(0, 30)
  }

  goTo(x: number, z: number, now = false): void {
    this.speed.set(0, 0)
    this.goal = new Vector3(x, 0, z)
    if (now) {
      this.target.copy(this.goal)
      this.goal = null
      this.place()
    }
  }

  shake(): void {
    this.shaking = 0.5
  }

  update(seconds: number): void {
    if (this.goal) {
      this.target.lerp(this.goal, 1 - Math.exp(-seconds * 6))
      if (this.target.distanceTo(this.goal) < 0.03) this.goal = null
    }
    if (this.speed.lengthSq() > 0.01) {
      this.target.x += this.speed.x * seconds
      this.target.z += this.speed.y * seconds
      this.speed.multiplyScalar(Math.exp(-seconds * 5))
    }
    this.shaking = Math.max(0, this.shaking - seconds)
    this.place()
  }

  /** Point on the ground below a point on the screen. */
  ground(x: number, y: number, height = 0): Vector3 | null {
    return this.aim(x, y).ray.intersectPlane(height ? new Plane(GROUND.normal, -height) : GROUND, new Vector3())
  }

  aim(x: number, y: number): Raycaster {
    this.ray.setFromCamera(new Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera)
    return this.ray
  }

  screen({ x, y, z }: Spot): { x: number; y: number } {
    const p = new Vector3(x, y, z).project(this.camera)
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height }
  }

  /** Corners of the visible ground: top left, top right, bottom right, bottom left. */
  corners(): Vector3[] {
    const { width, height } = this.size
    return ([[0, 0], [width, 0], [width, height], [0, height]] as const).map(([x, y]) => this.ground(x, y) ?? this.target.clone())
  }

  view(): Window {
    const [a, b, c, d] = this.corners() as [Vector3, Vector3, Vector3, Vector3]
    return { left: Math.min(a.x, d.x), right: Math.max(b.x, c.x), top: a.z, bottom: c.z }
  }

  private place(): void {
    this.target.x = Math.min(COLS - 1, Math.max(1, this.target.x))
    this.target.z = Math.min(ROWS - 2, Math.max(5, this.target.z))
    const jolt = this.shaking > 0 ? Math.sin(this.shaking * 70) * this.shaking * 0.25 : 0
    this.camera.position.set(this.target.x + jolt, Math.sin(TILT) * this.distance, this.target.z + Math.cos(TILT) * this.distance)
    this.camera.lookAt(this.target.x + jolt, 0, this.target.z)
    this.camera.updateMatrixWorld()
  }
}
