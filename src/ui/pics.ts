import { DirectionalLight, Box3, Group, HemisphereLight, Mesh, OrthographicCamera, Scene, Sphere, WebGLRenderer, ACESFilmicToneMapping } from 'three'
import { beaverParts, otterModel, walrusModel, type Part } from '../models/animals'
import { decorModel } from '../models/decor'
import { portalModel } from '../models/portal'
import { raiderParts } from '../models/raiders'
import { TOOL_ICONS } from '../models/icons'
import { goodModel, heartModel } from '../models/nature'
import { boatModel, forkModel, lighthouseModel } from '../models/shore'
import { Vox } from '../models/voxel'
import type { Job } from '../sim/beaver'
import { DECOR_KINDS, HOMES, type Species, type BuildingKind, type DecorKind } from '../sim/catalog'
import { GOODS, type Good } from '../sim/goods'
import type { PlaceId } from '../sim/lands'
import { buildingShape } from '../world/Village'
import { blocks, weather } from '../world/view'

const SIZE = 192
const cache = new Map<string, string>()
let studio: { renderer: WebGLRenderer; scene: Scene; camera: OrthographicCamera } | null = null

export const beaverPic = (b: { species: Species; job: Job; tier: number; grown: boolean }): string => `${b.species}-${b.job}-${b.tier}-${b.grown ? 1 : 0}`

/** Photo of a model from the game, taken once when it is first needed. */
export function photo(name: string): string {
  const known = cache.get(name)
  if (known) return known
  studio ??= open()
  const { renderer, scene, camera } = studio
  const model = subject(name)
  scene.add(model)
  const { center, radius } = new Box3().setFromObject(model).getBoundingSphere(new Sphere())
  const r = radius * (isAnimal(name) || name === 'otter' ? 0.86 : name.startsWith('raider') ? 0.74 : 0.9)
  Object.assign(camera, { left: -r, right: r, top: r, bottom: -r })
  camera.updateProjectionMatrix()
  camera.position.set(center.x + 6, center.y + 8.5, center.z + 14)
  camera.lookAt(center)
  // Pictures always show fair weather.
  const now = [weather.snow.value, weather.autumn.value] as const
  weather.snow.value = weather.autumn.value = 0
  renderer.render(scene, camera)
  ;[weather.snow.value, weather.autumn.value] = now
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

const ANIMALS = Object.values(HOMES) as string[]
const isAnimal = (name: string): boolean => ANIMALS.includes(name.split('-')[0]!) && name.includes('-')

function subject(name: string): Group {
  const group = new Group()
  const add = (vox: Vox, turn = 0): Group => {
    group.add(new Mesh(vox.mesh(0.1, true), blocks))
    group.rotation.y = turn
    return group
  }
  const assemble = (parts: Record<string, Part>): Group => {
    for (const { vox, joint } of Object.values(parts)) {
      const part = new Mesh(vox.mesh(0.1, true), blocks)
      part.position.set(...joint).multiplyScalar(0.1)
      group.add(part)
    }
    return group
  }
  if (isAnimal(name)) {
    const [species, job, tier, grown] = name.split('-') as [Species, Job, string, string]
    return assemble(beaverParts(job, Number(tier) as 1 | 2 | 3, grown === '1', species))
  }
  if (name.startsWith('raider')) {
    const [, who, chief] = name.split('-') as [string, PlaceId | 'boar' | 'badger' | 'ram', string]
    group.rotation.y = 1.15
    return assemble(who === 'boar' || who === 'badger' || who === 'ram' ? raiderParts('valley', false, who) : raiderParts(who, chief === '1'))
  }
  if (name.startsWith('portal')) return add(portalModel(name.endsWith('road') ? 'road' : 'tunnel', 2))
  if (name === 'walrus') return add(walrusModel(new Vox(), 0, 0, 0), 0.3)
  if (name === 'otter') return add(otterModel(), -0.5)
  if (name === 'boat') return add(boatModel(), -0.4)
  if (name === 'splitter') return add(forkModel(), 0.5)
  if (name.startsWith('lighthouse')) return add(lighthouseModel(Number(name.slice(-1))), -0.3)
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
  friends: ['.X...X.', 'XXX.XXX', '.X...X.', 'XXX.XXX', 'XXX.XXX', 'XXX.XXX', '.......'],
  world: ['.XXXXX.', 'X..X..X', 'X..X..X', 'XXXXXXX', 'X..X..X', 'X..X..X', '.XXXXX.'],
  plus: ['.......', '...X...', '...X...', '.XXXXX.', '...X...', '...X...', '.......'],
  minus: ['.......', '.......', '.......', '.XXXXX.', '.......', '.......', '.......'],
  card: ['.XXXXX.', '.X...X.', '.X.X.X.', '.XXXXX.', '.X.X.X.', '.X...X.', '.XXXXX.'],
  close: ['X.....X', 'XX...XX', '.XX.XX.', '..XXX..', '.XX.XX.', 'XX...XX', 'X.....X'],
  check: ['.......', '......X', '.....XX', 'X...XX.', 'XX.XX..', '.XXX...', '..X....'],
  menu: ['XXXXXXX', '.......', '.......', 'XXXXXXX', '.......', '.......', 'XXXXXXX'],
  sound: ['...X...', '..XX.X.', 'XXXX..X', 'XXXX..X', 'XXXX..X', '..XX.X.', '...X...'],
  mute: ['...X...', '..XX...', 'XXXXX.X', 'XXXX.X.', 'XXXXX.X', '..XX...', '...X...'],
  moon: ['..XXX..', '.XXX...', 'XXX....', 'XXX....', 'XXX...X', '.XXXXX.', '..XXX..'],
  turn: ['..XXX.X', '.X...XX', 'X...XXX', 'X......', 'X.....X', '.X...X.', '..XXX..'],
  list: ['X.XXXXX', '.......', 'X.XXXXX', '.......', 'X.XXXXX', '.......', 'X.XXXXX'],
  spring: ['.......', '.XX.XX.', 'XXX.XXX', '..XXX..', '...X...', '...X...', '..XXX..'],
  summer: ['...X...', '.X...X.', '..XXX..', 'X.XXX.X', '..XXX..', '.X...X.', '...X...'],
  autumn: ['...X...', '.X.X.X.', '.XXXXX.', 'XXXXXXX', '..XXX..', '...X...', '...X...'],
  winter: ['X..X..X', '.X.X.X.', '..XXX..', 'XXXXXXX', '..XXX..', '.X.X.X.', 'X..X..X'],
  star: ['...X...', '...X...', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'],
  sail: ['...X...', '...XX..', '...XXX.', '...XXXX', '...X...', 'XXXXXXX', '.XXXXX.'],
  move: ['...X...', '..XXX..', '.X.X.X.', 'XXXXXXX', '.X.X.X.', '..XXX..', '...X...'],
}
/** Small signs drawn in pixels, in the colour of the text. */
export function sign(name: keyof typeof PIXELS, label = ''): string {
  const cells = PIXELS[name].flatMap((row, y) => [...row].flatMap((c, x) => (c === 'X' ? [`M${x} ${y}h1v1h-1z`] : [])))
  return `<svg class="sign" viewBox="0 0 7 7" shape-rendering="crispEdges" fill="currentColor" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><path d="${cells.join('')}"/></svg>`
}
