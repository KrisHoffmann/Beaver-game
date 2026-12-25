/** One illustration: SVG content on its own canvas size. */
export interface Art {
  w: number
  h: number
  body: string
}

/** Shared outline, a warm dark brown instead of black. */
export const LINE = '#4b2f1f'
export const ink = (width = 2.4) => `stroke="${LINE}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`

export function gradient(id: string, from: string, to: string, angle: 'down' | 'across' = 'down'): string {
  const end = angle === 'down' ? 'x2="0" y2="1"' : 'x2="1" y2="0"'
  return `<linearGradient id="${id}" x1="0" y1="0" ${end}><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`
}

export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`
export const path = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`
export const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`
export const move = (x: number, y: number, content: string, scale = 1) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`

export function dataUri(art: Art, pixelWidth = art.w): string {
  const height = (pixelWidth * art.h) / art.w
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelWidth}" height="${height}" viewBox="0 0 ${art.w} ${art.h}">${art.body}</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
