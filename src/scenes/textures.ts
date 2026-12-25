import type * as Phaser from 'phaser'
import { ART, dataUri, type Art, type ArtName } from '../art'
import type { Pictures } from './paintTerrain'

/** Width in world units at which each picture is shown, so it can be rendered at exactly the right sharpness. */
export function displayWidth(name: ArtName): number {
  if (/^beaver/.test(name)) return 60
  if (/^otterFloat/.test(name)) return 92
  if (['log', 'plank', 'fish', 'berry', 'pie', 'jam'].includes(name)) return 27
  if (name === 'pine') return 52
  if (name === 'heart' || name === 'sawBlade') return 24
  if (name === 'butterfly') return 15
  return /^rock|lily|reeds|otter/.test(name) ? 60 : 72
}

export async function renderArt(scale: number): Promise<Pictures> {
  const entries = await Promise.all(
    (Object.entries(ART) as [ArtName, Art][]).map(async ([name, art]) => {
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(displayWidth(name) * scale)
      canvas.height = Math.ceil((canvas.width * art.h) / art.w)
      const image = new Image(canvas.width, canvas.height)
      image.src = dataUri(art, canvas.width)
      await image.decode()
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
      return [name, canvas] as const
    }),
  )
  return Object.fromEntries(entries) as Pictures
}

export function addTextures(textures: Phaser.Textures.TextureManager, pictures: Pictures): void {
  for (const [name, canvas] of Object.entries(pictures)) textures.addCanvas(name, canvas)
  soft(textures, 'dot', 32, 0.55)
  soft(textures, 'puff', 64, 0)
}

function soft(textures: Phaser.Textures.TextureManager, name: string, size: number, solid: number): void {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const fill = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  fill.addColorStop(solid, '#fff')
  fill.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, size, size)
  textures.addCanvas(name, canvas)
}
