import { DirectionalLight, Box3, Group, HemisphereLight, Mesh, OrthographicCamera, Scene, Sphere, WebGLRenderer, ACESFilmicToneMapping } from 'three'
import { beaverParts, foxParts, otterModel } from '../models/animals'
import { decorModel } from '../models/buildings'
import { TOOL_ICONS } from '../models/icons'
import { goodModel, heartModel } from '../models/nature'
import type { Vox } from '../models/voxel'
import type { Job } from '../sim/beaver'
import { DECOR_KINDS, type BuildingKind, type DecorKind } from '../sim/catalog'
import { GOODS, type Good } from '../sim/goods'
import { buildingShape } from '../world/Village'
import { blocks } from '../world/view'

const SIZE = 192
const cache = new Map<string, string>()
let studio: { renderer: WebGLRenderer; scene: Scene; camera: OrthographicCamera } | null = null

export const beaverPic = (b: { job: Job; tier: number; grown: boolean }): string => `beaver-${b.job}-${b.tier}-${b.grown ? 1 : 0}`

/** Photo of a model from the game, taken once when it is first needed. */
export function photo(name: string): string {
  const known = cache.get(name)
  if (known) return known
  studio ??= open()
  const { renderer, scene, camera } = studio
  const model = subject(name)
  scene.add(model)
  const { center, radius } = new Box3().setFromObject(model).getBoundingSphere(new Sphere())
  const r = radius * (name.startsWith('beaver') || name === 'otter' ? 0.86 : name === 'fox' || name === 'chief' ? 0.74 : 0.9)
  Object.assign(camera, { left: -r, right: r, top: r, bottom: -r })
  camera.updateProjectionMatrix()
  camera.position.set(center.x + 6, center.y + 8.5, center.z + 14)
  camera.lookAt(center)
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL()
  scene.remove(model)
  cache.set(name, url)
  return url
}

function open() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  renderer.setSize(SIZE, SIZE, false)
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.35
  const scene = new Scene()
  const sun = new DirectionalLight(0xffe6bd, 2.8)
  sun.position.set(-6, 13, 11)
  scene.add(new HemisphereLight(0xdfe9f0, 0x7a684a, 1.7), sun)
  return { renderer, scene, camera: new OrthographicCamera(-1, 1, 1, -1, 0.1, 60) }
}

function subject(name: string): Group {
  const group = new Group()
  const add = (vox: Vox, turn = 0): Group => {
    group.add(new Mesh(vox.mesh(0.1, true), blocks))
    group.rotation.y = turn
    return group
  }
  if (name.startsWith('beaver')) {
    const [, job, tier, grown] = name.split('-') as [string, Job, string, string]
    for (const { vox, joint } of Object.values(beaverParts(job, Number(tier) as 1 | 2 | 3, grown === '1'))) {
      const part = new Mesh(vox.mesh(0.1, true), blocks)
      part.position.set(...joint).multiplyScalar(0.1)
      group.add(part)
    }
    return group
  }
  if (name === 'fox' || name === 'chief') {
    for (const { vox, joint } of Object.values(foxParts(name === 'chief'))) {
      const part = new Mesh(vox.mesh(0.1, true), blocks)
      part.position.set(...joint).multiplyScalar(0.1)
      group.add(part)
    }
    group.rotation.y = 1.15
    return group
  }
  if (name === 'otter') return add(otterModel(), -0.5)
  if (name === 'heart') return add(heartModel(), 0.3)
  if (name in TOOL_ICONS) return add(TOOL_ICONS[name as keyof typeof TOOL_ICONS](), name === 'dam' ? 0 : 0.35)
  if ((GOODS as readonly string[]).includes(name)) return add(goodModel(name as Good), 0.5)
  if ((DECOR_KINDS as string[]).includes(name)) return add(decorModel(name as DecorKind))
  group.add(new Mesh(buildingShape(name.slice(0, -1) as BuildingKind, Number(name.slice(-1))), blocks))
  return group
}

/** Picture that is filled in after it was put on the page. */
export const pic = (name: string, className = '', label = ''): string =>
  `<img class="${className}" data-pic="${name}" alt="${label}" draggable="false">`
export function develop(root: ParentNode): void {
  root.querySelectorAll<HTMLImageElement>('img[data-pic]:not([src])').forEach((img) => (img.src = photo(img.dataset.pic!)))
}

const PIXELS = {
  close: ['X.....X', 'XX...XX', '.XX.XX.', '..XXX..', '.XX.XX.', 'XX...XX', 'X.....X'],
  check: ['.......', '......X', '.....XX', 'X...XX.', 'XX.XX..', '.XXX...', '..X....'],
  menu: ['XXXXXXX', '.......', '.......', 'XXXXXXX', '.......', '.......', 'XXXXXXX'],
  sound: ['...X...', '..XX.X.', 'XXXX..X', 'XXXX..X', 'XXXX..X', '..XX.X.', '...X...'],
  mute: ['...X...', '..XX...', 'XXXXX.X', 'XXXX.X.', 'XXXXX.X', '..XX...', '...X...'],
  moon: ['..XXX..', '.XXX...', 'XXX....', 'XXX....', 'XXX...X', '.XXXXX.', '..XXX..'],
  move: ['...X...', '..XXX..', '.X.X.X.', 'XXXXXXX', '.X.X.X.', '..XXX..', '...X...'],
}
/** Small signs drawn in pixels, in the colour of the text. */
export function sign(name: keyof typeof PIXELS, label = ''): string {
  const cells = PIXELS[name].flatMap((row, y) => [...row].flatMap((c, x) => (c === 'X' ? [`M${x} ${y}h1v1h-1z`] : [])))
  return `<svg class="sign" viewBox="0 0 7 7" shape-rendering="crispEdges" fill="currentColor" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><path d="${cells.join('')}"/></svg>`
}
