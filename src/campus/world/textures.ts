import * as THREE from 'three'

/** Every texture is drawn in code, so the campus downloads no image assets besides the logo. */
type Ctx = CanvasRenderingContext2D

export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(width: number, height: number, draw: (ctx: Ctx, w: number, h: number) => void) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  draw(el.getContext('2d')!, width, height)
  return el
}

function texture(el: HTMLCanvasElement, { repeat = true, color = true } = {}) {
  const t = new THREE.CanvasTexture(el)
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Seamless blotches: each is drawn wrapped around the edges. */
function blotches(ctx: Ctx, size: number, rand: () => number, count: number, radius: [number, number], colors: string[], alpha: number) {
  ctx.globalAlpha = alpha
  for (let i = 0; i < count; i++) {
    const r = radius[0] + rand() * (radius[1] - radius[0])
    const x = rand() * size
    const y = rand() * size
    const color = colors[Math.floor(rand() * colors.length)]
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      if (x + ox < -r || x + ox > size + r || y + oy < -r || y + oy > size + r) continue
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
      g.addColorStop(0, color)
      g.addColorStop(1, `${color}00`)
      ctx.fillStyle = g
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2)
    }
  }
  ctx.globalAlpha = 1
}

const speckle = (ctx: Ctx, size: number, rand: () => number, count: number, colors: string[], max = 2) => {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)]
    ctx.fillRect(rand() * size, rand() * size, 0.5 + rand() * max, 0.5 + rand() * max)
  }
}

export const concrete = () => texture(canvas(1024, 1024, (ctx, w) => {
  const rand = seeded(3)
  ctx.fillStyle = '#cfc8bb'
  ctx.fillRect(0, 0, w, w)
  blotches(ctx, w, rand, 130, [60, 260], ['#e2dccf', '#b9b1a2', '#c9bfae'], 0.3)
  speckle(ctx, w, rand, 5000, ['#a89f8f44', '#f1ece155', '#8d857533'], 2)
  // Board joints and tie holes every 2 m
  ctx.strokeStyle = '#8f877766'
  ctx.lineWidth = 2
  for (const p of [1, 513]) { ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.moveTo(p, 0); ctx.lineTo(p, w); ctx.stroke() }
  ctx.fillStyle = '#7d756688'
  for (const x of [128, 384, 640, 896]) for (const y of [128, 384, 640, 896]) { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill() }
}))

export const plaster = () => texture(canvas(512, 512, (ctx, w) => {
  const rand = seeded(8)
  ctx.fillStyle = '#efe8da'
  ctx.fillRect(0, 0, w, w)
  blotches(ctx, w, rand, 60, [40, 170], ['#f7f2e8', '#e6dcc9'], 0.3)
  speckle(ctx, w, rand, 1500, ['#ffffff55', '#d9cfba44'], 1.6)
}))

export const wood = (dark = false) => texture(canvas(1024, 1024, (ctx, w) => {
  const rand = seeded(dark ? 21 : 12)
  const tones = dark ? ['#4a2f1d', '#533621', '#43291a', '#5b3c26'] : ['#a8713f', '#b27b47', '#9d6838', '#bb8550']
  const planks = 8
  const pw = w / planks
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = tones[i % tones.length]
    ctx.fillRect(i * pw, 0, pw, w)
    ctx.save()
    ctx.beginPath()
    ctx.rect(i * pw, 0, pw, w)
    ctx.clip()
    for (let g = 0; g < 46; g++) {
      const x = i * pw + rand() * pw
      const bend = (rand() - 0.5) * 18
      ctx.strokeStyle = rand() > 0.5 ? '#2b170a1c' : '#ffdfb41a'
      ctx.lineWidth = 0.6 + rand() * 2.6
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.bezierCurveTo(x + bend, w / 3, x - bend, (2 * w) / 3, x, w)
      ctx.stroke()
    }
    ctx.restore()
    ctx.fillStyle = '#1e0f0666'
    ctx.fillRect(i * pw, 0, 2, w)
  }
}))

/** Terrazzo with brass joints, 4 m square. */
export const terrazzo = () => texture(canvas(1024, 1024, (ctx, w) => {
  const rand = seeded(5)
  ctx.fillStyle = '#cbbfa9'
  ctx.fillRect(0, 0, w, w)
  const chips = ['#8d7a60', '#efe7d7', '#6a5a48', '#b59468', '#9c4e34', '#37414f', '#ddd0b8']
  for (let i = 0; i < 5200; i++) {
    const [x, y, r] = [rand() * w, rand() * w, 1 + rand() * 4.2]
    ctx.fillStyle = chips[Math.floor(rand() * chips.length)]
    ctx.globalAlpha = 0.75
    ctx.beginPath()
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rand()
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8)
    }
    ctx.fill()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = '#a8823a'
  for (const p of [0, 512]) { ctx.fillRect(p, 0, 3, w); ctx.fillRect(0, p, w, 3) }
}))

export const resin = () => texture(canvas(512, 512, (ctx, w) => {
  const rand = seeded(15)
  ctx.fillStyle = '#8f959c'
  ctx.fillRect(0, 0, w, w)
  blotches(ctx, w, rand, 60, [40, 180], ['#9ba1a8', '#82888f'], 0.35)
  speckle(ctx, w, rand, 2600, ['#ffffff22', '#2b313a22'], 2)
}))

export const carpet = () => texture(canvas(512, 512, (ctx, w) => {
  const rand = seeded(9)
  ctx.fillStyle = '#33415f'
  ctx.fillRect(0, 0, w, w)
  speckle(ctx, w, rand, 26000, ['#3f4f72', '#293550', '#4a5a7c', '#2f3c5a'], 2.2)
}))

export const brick = () => texture(canvas(1024, 1024, (ctx, w) => {
  const rand = seeded(31)
  ctx.fillStyle = '#c4ad94'
  ctx.fillRect(0, 0, w, w)
  const [bw, bh, gap] = [128, 42.667, 5]
  for (let r = 0; r < 24; r++) for (let c = -1; c < 9; c++) {
    const x = c * bw + (r % 2) * (bw / 2)
    const hue = 13 + ((r * 7 + ((c + 8) % 8) * 13) % 9)
    const light = 36 + ((r * 5 + ((c + 8) % 8) * 11) % 13)
    ctx.fillStyle = `hsl(${hue} 43% ${light}%)`
    ctx.fillRect(x + gap / 2, r * bh + gap / 2, bw - gap, bh - gap)
  }
  speckle(ctx, w, rand, 9000, ['#00000018', '#ffffff12', '#3a160c22'], 4)
}))

export const paving = () => texture(canvas(1024, 1024, (ctx, w) => {
  const rand = seeded(44)
  ctx.fillStyle = '#75695a'
  ctx.fillRect(0, 0, w, w)
  const s = w / 4
  for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
    ctx.fillStyle = `hsl(32 ${12 + rand() * 7}% ${55 + rand() * 11}%)`
    ctx.fillRect(c * s + (r % 2) * (s / 2) + 2, r * (s / 2) + 2, s - 4, s / 2 - 4)
  }
  speckle(ctx, w, rand, 9000, ['#ffffff14', '#00000018'], 3)
}))

export const grass = () => texture(canvas(1024, 1024, (ctx, w) => {
  const rand = seeded(77)
  ctx.fillStyle = '#47592b'
  ctx.fillRect(0, 0, w, w)
  blotches(ctx, w, rand, 90, [60, 240], ['#5f7036', '#36481f', '#6f7a3c'], 0.4)
  for (let i = 0; i < 16000; i++) {
    ctx.strokeStyle = ['#7d8a42', '#33451d', '#556a2d', '#8c9450'][Math.floor(rand() * 4)] + '88'
    const [x, y] = [rand() * w, rand() * w]
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + (rand() - 0.5) * 6, y - 4 - rand() * 8)
    ctx.stroke()
  }
}))

/** A cluster of leaves with transparency, used on foliage cards. */
export const leaves = () => {
  const t = texture(canvas(256, 256, (ctx, w) => {
    const rand = seeded(101)
    for (let i = 0; i < 92; i++) {
      const a = rand() * Math.PI * 2
      const d = Math.sqrt(rand()) * w * 0.4
      ctx.save()
      ctx.translate(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d)
      ctx.rotate(rand() * Math.PI * 2)
      const l = 13 + rand() * 15
      const g = ctx.createLinearGradient(0, -l, 0, l)
      const light = 46 + rand() * 34
      g.addColorStop(0, `hsl(${74 + rand() * 24} 16% ${light + 16}%)`)
      g.addColorStop(1, `hsl(${84 + rand() * 24} 18% ${light - 8}%)`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(0, 0, l * 0.36, l, 0, 0, 7)
      ctx.fill()
      ctx.restore()
    }
  }), { repeat: false })
  t.generateMipmaps = true
  return t
}

/**
 * Geometric relief after imigongo, the Rwandan art of raised spirals and zigzags.
 * Returns the colour map and a matching height map.
 */
export function imigongo() {
  const size = 1024
  const draw = (colors: [string, string, string], edge: string) => canvas(size, size, (ctx) => {
    ctx.fillStyle = colors[0]
    ctx.fillRect(0, 0, size, size)
    const cell = size / 2
    for (let r = -1; r < 3; r++) for (let c = -1; c < 3; c++) {
      for (let k = 5; k > 0; k--) {
        const half = (cell / 2) * (k / 5)
        ctx.fillStyle = colors[k % 3]
        ctx.strokeStyle = edge
        ctx.lineWidth = 5
        const [x, y] = [c * cell + cell / 2, r * cell + cell / 2]
        ctx.beginPath()
        ctx.moveTo(x, y - half)
        ctx.lineTo(x + half, y)
        ctx.lineTo(x, y + half)
        ctx.lineTo(x - half, y)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
    }
  })
  return {
    map: texture(draw(['#1c1a1c', '#8e3a22', '#eadfc9'], '#2a1a14')),
    bump: texture(draw(['#000000', '#808080', '#ffffff'], '#303030'), { color: false }),
  }
}

/** Soft dark ellipse that grounds furniture where real-time shadows are not rendered. */
export const blob = () => texture(canvas(128, 128, (ctx, w) => {
  const g = ctx.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2)
  g.addColorStop(0, 'rgba(8,8,14,0.62)')
  g.addColorStop(0.55, 'rgba(8,8,14,0.3)')
  g.addColorStop(1, 'rgba(8,8,14,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, w)
}), { repeat: false })
