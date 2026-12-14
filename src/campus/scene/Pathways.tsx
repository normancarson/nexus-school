import { useMemo } from 'react'
import * as THREE from 'three'
import { Clickable } from '../robots/Robots'
import { useCampus } from '../store'
import { Batch, type Placement } from '../world/batch'
import { backdrop, DISPLAY, INK, label, plane, screenMaterial, sign } from '../world/screens'
import { seeded } from '../world/textures'
import { foliage } from './Landscape'
import { workstation } from './RoboticsLab'

const PORTALS = [
  { x: -7.6, anchor: 'business', title: 'Business Administration', sub: 'Program 01', accent: 'gold', build: business },
  { x: 0, anchor: 'it', title: 'Information Technology', sub: 'Program 02', accent: 'navy', build: technology },
  { x: 7.6, anchor: 'health', title: 'Applied Health Science', sub: 'Program 03', accent: 'clay', build: health },
] as const

const W = 6.2
const D = 5.4
const H = 3.9
const FRONT = -39.85

/** Three learning environments set into the back wall, one per featured program. */
export function Pathways() {
  const open = useCampus((s) => s.open)
  const hall = useMemo(buildHall, [])
  const portals = useMemo(() => PORTALS.map((p) => ({ ...p, object: portal(p) })), [])
  return (
    <group>
      <primitive object={hall} />
      {portals.map(({ x, anchor, object }) => (
        <Clickable key={anchor} position={[x, 0, FRONT]} onSelect={() => open({ kind: 'page', page: 'programs', anchor })}>
          <primitive object={object} />
        </Clickable>
      ))}
    </group>
  )
}

function buildHall() {
  const b = new Batch()
  // Wall around and above the portals
  b.box('concrete', [24, 5.4 - H - 0.1, 0.3], [0, H + 0.1, FRONT])
  for (const [x, w] of [[-11.35, 1.3], [-3.8, 1.2], [3.8, 1.2], [11.35, 1.3]]) b.box('concrete', [w, H + 0.1, 0.3], [x, 0, FRONT])
  const benches: [number, number][] = [[-8, -33.6], [0, -32.6], [8, -33.6]]
  for (const [x, z] of benches) {
    b.box('concrete', [2.7, 0.4, 1.2], [x, 0, z])
    b.soft('wood', [2.8, 0.06, 0.55], [x, 0.4, z + 0.36], 0.012)
    b.box('soil', [2.5, 0.03, 0.5], [x, 0.4, z - 0.28], { shadow: false })
    b.ground(3.8, 2.2, [x, 0, z])
  }
  // Inlaid route lines lead to each portal
  for (const p of PORTALS) b.box(p.accent === 'navy' ? 'glowTeal' : 'gold', [0.05, 0.006, 5.2], [p.x, 0, -37.2], { shadow: false })
  // Notice rail on the side wall
  b.box('walnut', [0.06, 2.2, 5.6], [-11.8, 0.9, -25.2])
  const group = b.build()
  const rand = seeded(64)
  const greens = ['#7f9a48', '#9bb05b', '#5c7c3a', '#b4bd6a']
  const cards: Placement[] = benches.flatMap(([x, z]) => Array.from({ length: 55 }, (): Placement => ({
    at: [x + (rand() - 0.5) * 2.4, 0.55 + rand() * 0.7, z - 0.28 + (rand() - 0.5) * 0.4],
    rotate: [(rand() - 0.5) * 1.2, rand() * 6.3, rand()], scale: 0.32 + rand() * 0.35, color: greens[Math.floor(rand() * 4)],
  })))
  const title = sign('Academic Pathways', 0.62, { color: '#0b1f4d', weight: 600 })
  title.position.set(0, 4.75, FRONT + 0.17)
  const note = plane(5.2, 1.9, screenMaterial(1040, 380, (ctx, w, h) => {
    backdrop(ctx, w, h)
    label(ctx, 'More pathways', 50, 84, 48, { font: DISPLAY })
    ;['Communication & Media', 'Professional Studies', 'Education', 'AI & Digital Skills'].forEach((t, i) => {
      const [x, y] = [50 + (i % 2) * 500, 190 + Math.floor(i / 2) * 100]
      ctx.fillStyle = INK.gold
      ctx.fillRect(x, y - 24, 8, 30)
      label(ctx, t, x + 28, y, 35)
    })
  }))
  note.position.set(-11.75, 2, -25.2)
  note.rotation.y = Math.PI / 2
  group.add(foliage(cards, null), title, note)
  return group
}

function portal({ title, sub, accent, build }: (typeof PORTALS)[number]) {
  const b = new Batch()
  // Room shell
  b.box(accent === 'clay' ? 'resin' : 'wood', [W, 0.1, D], [0, -0.08, -D / 2], { shadow: false })
  b.box('plaster', [W + 0.4, 0.2, D], [0, H, -D / 2])
  b.box('plaster', [0.2, H, D], [-W / 2 - 0.1, 0, -D / 2])
  b.box('plaster', [0.2, H, D], [W / 2 + 0.1, 0, -D / 2])
  b.box(accent, [W + 0.4, H, 0.2], [0, 0, -D - 0.1])
  for (const z of [-1.4, -3.4]) b.box('lightWarm', [W - 1, 0.02, 0.1], [0, H - 0.03, z], { shadow: false })
  // Arch
  const glow = accent === 'navy' ? 'glowTeal' : 'glowGold'
  for (const s of [-1, 1]) {
    b.box('walnut', [0.18, H + 0.1, 0.62], [s * (W / 2 + 0.02), 0, 0])
    b.box(glow, [0.02, H, 0.03], [s * (W / 2 - 0.08), 0, 0.24], { shadow: false })
  }
  b.box('walnut', [W + 0.22, 0.18, 0.62], [0, H - 0.06, 0])
  b.box(glow, [W - 0.1, 0.02, 0.03], [0, H - 0.08, 0.24], { shadow: false })
  const extras = build(b)
  const group = b.build()
  const name = sign(title, 0.36)
  name.position.set(0, 3.36, 0.12)
  const backing = plane(Math.min(W - 0.2, 4.9), 0.74, screenMaterial(8, 8, (ctx) => {
    ctx.fillStyle = '#0a1020'
    ctx.fillRect(0, 0, 8, 8)
  }, { brightness: 1 }))
  backing.position.set(0, 3.44, 0.1)
  const number = sign(sub, 0.17, { color: '#f0cf80', font: '"Inter Variable", sans-serif' })
  number.position.set(0, 3.66, 0.12)
  // A surface that makes the whole opening selectable
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0.3), new THREE.MeshBasicMaterial({ visible: false }))
  group.add(backing, name, number, hit, ...extras)
  return group
}

const display = (w: number, h: number, x: number, y: number, z: number, material: THREE.Material) => {
  const p = plane(w, h, material)
  p.position.set(x, y, z)
  return p
}

function officeChair(b: Batch, x: number, z: number, turn: number) {
  const s = Math.sin(turn)
  const c = Math.cos(turn)
  b.soft('fabricBlue', [0.48, 0.08, 0.46], [x, 0.44, z], 0.035, { rotate: [0, turn, 0] })
  b.soft('fabricBlue', [0.46, 0.5, 0.06], [x + s * 0.23, 0.58, z + c * 0.23], 0.03, { rotate: [0, turn, 0] })
  b.cylinder('steel', [0.025, 0.025, 0.4], [x, 0.05, z], {}, 12)
  b.cylinder('graphite', [0.05, 0.27, 0.05], [x, 0, z], {}, 5)
}

function business(b: Batch) {
  // Meeting table with papers and laptops
  b.soft('walnut', [2.9, 0.06, 1.15], [-0.5, 0.71, -2.1], 0.025)
  for (const x of [-1.6, 0.6]) b.soft('graphite', [0.08, 0.71, 0.8], [x, 0, -2.1], 0.02)
  for (const [x, z, t] of [[-1.3, -1.2, 0], [-0.2, -1.2, 0], [-1.3, -3, Math.PI], [0.1, -3, Math.PI]]) officeChair(b, x, z, t)
  for (const [x, z, t] of [[-1.2, -1.85, 0], [0.1, -2.35, Math.PI]]) {
    b.soft('steel', [0.34, 0.015, 0.24], [x, 0.77, z], 0.005, { rotate: [0, t, 0] })
    b.soft('black', [0.34, 0.22, 0.012], [x, 0.78, z - Math.cos(t) * 0.14], 0.005, { rotate: [-Math.cos(t) * 0.25, 0, 0] })
  }
  b.soft('white', [0.21, 0.006, 0.3], [-0.5, 0.77, -2], 0.002, { rotate: [0, 0.3, 0] }).soft('white', [0.21, 0.006, 0.3], [-0.35, 0.775, -2.2], 0.002, { rotate: [0, -0.2, 0] })
  b.ground(4.2, 3.2, [-0.5, 0, -2.1])
  // Standing desk and product prototypes on a shelf
  b.soft('wood', [0.5, 0.04, 1.5], [2.7, 1.05, -2.6], 0.01).soft('graphite', [0.4, 1.05, 0.08], [2.7, 0, -2], 0.02).soft('graphite', [0.4, 1.05, 0.08], [2.7, 0, -3.2], 0.02)
  b.cylinder('clay', [0.08, 0.08, 0.2], [2.7, 1.09, -2.3]).soft('gold', [0.18, 0.18, 0.18], [2.7, 1.09, -2.65], 0.02).cylinder('white', [0.02, 0.12, 0.24], [2.7, 1.09, -3])
  return [display(3.7, 1.75, -0.4, 2, -D + 0.02, screenMaterial(1110, 525, (ctx, w, h, t) => {
    backdrop(ctx, w, h)
    label(ctx, 'Business plan exercise', 44, 66, 34)
    label(ctx, 'Sample data', w - 44, 66, 24, { color: INK.soft, align: 'right' })
    const grow = Math.min(1, 0.4 + (t % 9) / 2)
    ;[0.34, 0.42, 0.4, 0.55, 0.63, 0.78, 0.9].forEach((v, i) => {
      ctx.fillStyle = i === 6 ? INK.gold : '#3f63b5'
      ctx.fillRect(60 + i * 78, 440 - v * 320 * grow, 50, v * 320 * grow)
    })
    ctx.lineWidth = 46
    let a = -Math.PI / 2
    for (const [part, color] of [[0.42, INK.gold], [0.27, INK.teal], [0.19, '#3f63b5'], [0.12, INK.clay]] as const) {
      ctx.strokeStyle = color
      ctx.beginPath(); ctx.arc(860, 280, 112, a + 0.03, a + part * Math.PI * 2); ctx.stroke()
      a += part * Math.PI * 2
    }
  }, { zone: 'pathways' }))]
}

function technology(b: Batch) {
  workstation(b, -1.75, -2.6, 0)
  workstation(b, 0.2, -2.6, 0)
  // Server racks
  for (const z of [-1.7, -2.6, -3.5, -4.4]) {
    b.soft('black', [0.9, 2.3, 0.8], [2.55, 0, z], 0.02)
    for (let y = 0.2; y < 2.1; y += 0.16) {
      b.box('graphite', [0.02, 0.12, 0.7], [2.09, y, z], { shadow: false })
      for (let k = 0; k < 4; k++) if ((k * 3 + Math.round(y * 20) + Math.round(z * 10)) % 4) b.box((k + Math.round(y * 10)) % 5 ? 'glowTeal' : 'glowGold', [0.01, 0.016, 0.024], [2.078, y + 0.05, z - 0.26 + k * 0.07], { shadow: false })
    }
  }
  // Cable tray overhead
  b.box('steel', [5.6, 0.03, 0.4], [0, 3.15, -4.2], { shadow: false })
  for (const [i, m] of (['clay', 'gold', 'navy', 'fabricBlue'] as const).entries()) b.box(m, [5.6, 0.04, 0.05], [0, 3.18, -4.34 + i * 0.09], { shadow: false })
  const code = screenMaterial(512, 300, (ctx, w, h, t) => {
    ctx.fillStyle = '#0c1226'
    ctx.fillRect(0, 0, w, h)
    const rows = ['def pathway(student):', '    goals = student.goals', '    skills = assess(student)', '    for course in catalog:', '        if fits(course, goals):', '            yield course', '', 'print(list(pathway(me)))']
    const typed = Math.floor(t * 14) % 260
    let n = 0
    rows.forEach((r, i) => {
      const visible = r.slice(0, Math.max(0, typed - n))
      n += r.length
      label(ctx, String(i + 1), 20, 36 + i * 33, 18, { color: '#4d639b' })
      ctx.font = '500 20px ui-monospace, Consolas, monospace'
      ctx.fillStyle = /def|for|if|yield|print/.test(r) ? '#f0c65a' : '#cfe3f5'
      ctx.fillText(visible, 54, 36 + i * 33)
    })
  }, { zone: 'pathways' })
  return [
    display(0.82, 0.47, -1.75, 1.205, -2.6 - 0.22 + 0.018, code),
    display(0.82, 0.47, 0.2, 1.205, -2.6 - 0.22 + 0.018, code),
    display(3.7, 1.6, -1, 2.15, -D + 0.02, screenMaterial(1110, 480, (ctx, w, h, t) => {
      backdrop(ctx, w, h)
      label(ctx, 'Network map', 44, 62, 34)
      label(ctx, 'Illustration', w - 44, 62, 24, { color: INK.soft, align: 'right' })
      const hub = [w / 2, 260]
      const spokes = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        return [hub[0] + Math.cos(a) * 390, hub[1] + 10 + Math.sin(a) * 140]
      })
      spokes.forEach(([x, y], i) => {
        ctx.strokeStyle = INK.line
        ctx.lineWidth = 4
        ctx.beginPath(); ctx.moveTo(hub[0], hub[1]); ctx.lineTo(x, y); ctx.stroke()
        const p = (t * 0.5 + i * 0.31) % 1
        ctx.fillStyle = INK.gold
        ctx.beginPath(); ctx.arc(hub[0] + (x - hub[0]) * p, hub[1] + (y - hub[1]) * p, 7, 0, 7); ctx.fill()
        ctx.fillStyle = '#2f7f9c'
        ctx.beginPath(); ctx.roundRect(x - 34, y - 22, 68, 44, 8); ctx.fill()
      })
      ctx.fillStyle = INK.teal
      ctx.beginPath(); ctx.arc(hub[0], hub[1], 44, 0, 7); ctx.fill()
    }, { zone: 'pathways' })),
  ]
}

function health(b: Batch) {
  // Laboratory bench with microscope, flasks and a centrifuge
  b.soft('white', [3.2, 0.06, 0.85], [-1.1, 0.88, -4.4], 0.012)
  for (const x of [-2.2, -1.1, 0]) b.soft('white', [1.02, 0.86, 0.7], [x, 0, -4.4], 0.02).soft('steel', [0.3, 0.02, 0.03], [x, 0.66, -4.03], 0.006)
  b.ground(4, 1.8, [-1.1, 0, -4.2])
  b.soft('graphite', [0.2, 0.04, 0.26], [-2.1, 0.94, -4.35], 0.01).soft('ceramic', [0.06, 0.32, 0.08], [-2.1, 0.96, -4.45], 0.02)
  b.cylinder('ceramic', [0.032, 0.026, 0.22], [-2.1, 1.14, -4.32], { rotate: [0.35, 0, 0] }).cylinder('graphite', [0.02, 0.02, 0.09], [-2.1, 1.07, -4.32]).soft('steel', [0.13, 0.01, 0.12], [-2.1, 1.05, -4.31], 0.003)
  for (const [x, m] of [[-1.4, 'glowTeal'], [-1.2, 'glowGold'], [-1, 'glowTeal']] as const) {
    b.cylinder('glass', [0.022, 0.07, 0.18], [x, 0.94, -4.35], { shadow: false })
    b.cylinder(m, [0.045, 0.062, 0.05], [x, 0.945, -4.35], { shadow: false })
  }
  b.cylinder('ceramic', [0.2, 0.22, 0.24], [-0.1, 0.94, -4.4], {}, 36).cylinder('graphite', [0.15, 0.15, 0.02], [-0.1, 1.18, -4.4])
  // Examination couch used in simulations
  b.soft('steel', [0.7, 0.06, 1.8], [2, 0.6, -2.7], 0.02).soft('fabricBlue', [0.72, 0.1, 1.82], [2, 0.66, -2.7], 0.045)
  b.soft('white', [0.5, 0.09, 0.34], [2, 0.76, -3.4], 0.04)
  for (const x of [1.75, 2.25]) for (const z of [-3.4, -2]) b.cylinder('steel', [0.02, 0.02, 0.6], [x, 0, z])
  b.ground(1.6, 2.6, [2, 0, -2.7])
  // DNA model on a plinth
  b.cylinder('white', [0.34, 0.38, 0.6], [-0.9, 0, -1.9], {}, 40)
  b.ground(1.3, 1.3, [-0.9, 0, -1.9])
  for (let i = 0; i < 34; i++) {
    const a = i * 0.42
    const y = 0.68 + i * 0.047
    const at = (o: number): [number, number, number] => [-0.9 + Math.cos(a + o) * 0.23, y, -1.9 + Math.sin(a + o) * 0.23]
    b.add('clay', new THREE.SphereGeometry(0.037, 14, 10), at(0))
    b.add('navy', new THREE.SphereGeometry(0.037, 14, 10), at(Math.PI))
    if (i % 2 === 0) b.add(i % 4 ? 'gold' : 'steel', new THREE.CylinderGeometry(0.011, 0.011, 0.44, 8).rotateZ(Math.PI / 2).rotateY(-a), [-0.9, y, -1.9])
  }
  return [display(3.9, 1.6, 0.2, 2.25, -D + 0.02, screenMaterial(1170, 480, (ctx, w, h, t) => {
    backdrop(ctx, w, h, '#1b3f5c')
    label(ctx, 'Community health simulation', 44, 62, 34)
    label(ctx, 'Illustration', w - 44, 62, 24, { color: INK.soft, align: 'right' })
    ctx.strokeStyle = INK.teal
    ctx.lineWidth = 6
    ctx.beginPath()
    for (let x = 44; x < w - 44; x += 3) {
      const p = ((x / 210 - t * 0.7) % 1 + 1) % 1
      const beat = 14 * Math.exp(-((p - 0.18) ** 2) / 0.0012) - 20 * Math.exp(-((p - 0.29) ** 2) / 0.0002) + 112 * Math.exp(-((p - 0.33) ** 2) / 0.00022) - 30 * Math.exp(-((p - 0.375) ** 2) / 0.0003) + 24 * Math.exp(-((p - 0.58) ** 2) / 0.003)
      if (x === 44) ctx.moveTo(x, 280 - beat)
      else ctx.lineTo(x, 280 - beat)
    }
    ctx.stroke()
    ;['Epidemiology', 'Health policy', 'Health informatics'].forEach((s, i) => label(ctx, s, 44 + i * 370, 426, 30, { color: INK.soft }))
  }, { zone: 'pathways' }))]
}
