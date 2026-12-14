import * as THREE from 'three'
import type { ZoneId } from './layout'

export type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => void

interface Animated { zone: ZoneId; draw: Draw; texture: THREE.CanvasTexture; ctx: CanvasRenderingContext2D }
const animated: Animated[] = []

export const DISPLAY = '"Fraunces Variable", Georgia, serif'
export const SANS = '"Inter Variable", system-ui, sans-serif'
export const INK = { bg: '#0a1226', panel: '#12214a', line: '#2b4480', text: '#f4efe4', soft: '#aebbd6', gold: '#e6b422', teal: '#3cc4c7', clay: '#cf6a43' }

/**
 * A display drawn on a canvas. Pass `zone` to keep redrawing it while visitors
 * can see that zone; leave it out for still content.
 */
export function screenMaterial(width: number, height: number, draw: Draw, { zone, transparent = false, brightness = 1.15 }: { zone?: ZoneId; transparent?: boolean; brightness?: number } = {}) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  const ctx = el.getContext('2d')!
  draw(ctx, width, height, 0)
  const texture = new THREE.CanvasTexture(el)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  if (zone) animated.push({ zone, draw, texture, ctx })
  return new THREE.MeshBasicMaterial({
    map: texture,
    color: new THREE.Color(brightness, brightness, brightness),
    transparent,
    depthWrite: !transparent,
    side: transparent ? THREE.DoubleSide : THREE.FrontSide,
  })
}

let cursor = 0
/** Redraws one animated display per call, so the cost is spread over frames. */
export function refreshScreens(time: number, visible: ReadonlySet<ZoneId>) {
  const list = animated.filter((s) => visible.has(s.zone))
  if (!list.length) return
  const s = list[cursor++ % list.length]
  s.draw(s.ctx, s.ctx.canvas.width, s.ctx.canvas.height, time)
  s.texture.needsUpdate = true
}

export function plane(width: number, height: number, material: THREE.Material) {
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
}

/* ---- drawing helpers ---- */

export function backdrop(ctx: CanvasRenderingContext2D, w: number, h: number, top = '#13265a', bottom = INK.bg) {
  const g = ctx.createLinearGradient(0, 0, w * 0.4, h)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

export function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  let line = ''
  for (const word of text.split(' ')) {
    if (line && ctx.measureText(`${line} ${word}`).width > maxWidth) {
      ctx.fillText(line, x, y)
      line = word
      y += lineHeight
    } else line = line ? `${line} ${word}` : word
  }
  ctx.fillText(line, x, y)
  return y + lineHeight
}

export function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, { color = INK.text, font = SANS, weight = 500, align = 'left' as CanvasTextAlign } = {}) {
  ctx.fillStyle = color
  ctx.font = `${weight} ${size}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y)
}

/** Text on a transparent plane, for signs mounted on walls and glass. */
export function sign(text: string, height: number, { color = '#f4efe4', font = DISPLAY, weight = 500, tracking = 0 } = {}) {
  const px = 128
  const probe = document.createElement('canvas').getContext('2d')!
  const style = `${weight} ${px * 0.72}px ${font}`
  probe.font = style
  probe.letterSpacing = `${tracking}px`
  const width = Math.ceil(probe.measureText(text).width) + 24
  const material = screenMaterial(width, px, (ctx) => {
    ctx.font = style
    ctx.letterSpacing = `${tracking}px`
    ctx.fillStyle = color
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 12, px / 2 + 4)
  }, { transparent: true, brightness: 1 })
  return plane((width / px) * height, height, material)
}

let emblem: HTMLImageElement
export async function loadEmblem() {
  emblem = new Image()
  emblem.src = '/emblem.png'
  await emblem.decode()
}
export function drawEmblem(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, { plate = true } = {}) {
  const width = (emblem.width / emblem.height) * height
  if (plate) {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(x - height * 0.1, y - height * 0.1, width + height * 0.2, height * 1.2, height * 0.12)
    ctx.fill()
  }
  ctx.drawImage(emblem, x, y, width, height)
  return width
}
