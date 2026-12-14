import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { Clickable } from '../robots/Robots'
import { useCampus } from '../store'
import { TOPICS } from '../topics'
import { Batch, instances, type Placement } from '../world/batch'
import { backdrop, DISPLAY, INK, label, plane, screenMaterial, sign, type Draw } from '../world/screens'
import { seeded } from '../world/textures'

const CENTER: [number, number] = [-24, -31]
const RADIUS = 7.7

/** Ten exhibits in an arc around a model of a neural network. */
export function AiLab() {
  const open = useCampus((s) => s.open)
  const room = useMemo(buildRoom, [])
  const exhibits = useMemo(() => TOPICS.map((topic, i) => {
    const angle = THREE.MathUtils.degToRad(188 + (i * 152) / (TOPICS.length - 1))
    return { topic, object: exhibit(topic.title, ART[topic.id]), x: CENTER[0] + Math.cos(angle) * RADIUS, z: CENTER[1] + Math.sin(angle) * RADIUS * 0.98 + 1.4, turn: -angle - Math.PI / 2 }
  }), [])
  return (
    <group>
      <primitive object={room} />
      <Network />
      {exhibits.map(({ topic, object, x, z, turn }) => (
        <Clickable key={topic.id} position={[x, 0, z]} rotation={[0, turn, 0]} onSelect={() => open({ kind: 'topic', id: topic.id })}>
          <primitive object={object} />
        </Clickable>
      ))}
    </group>
  )
}

function buildRoom() {
  const b = new Batch()
  const [x, z] = CENTER
  b.cylinder('white', [2.1, 2.2, 0.5], [x, 0, z], {}, 72)
  b.cylinder('walnut', [2.2, 2.2, 0.05], [x, 0.5, z], {}, 72)
  b.cylinder('black', [1.85, 1.85, 0.02], [x, 0.545, z], { shadow: false }, 72)
  b.add('glowTeal', new THREE.TorusGeometry(2.21, 0.01, 8, 96).rotateX(Math.PI / 2), [x, 0.44, z], { shadow: false })
  b.ground(6.4, 6.4, [x, 0, z])
  // Ring light above the table
  b.add('graphite', new THREE.TorusGeometry(2.6, 0.05, 12, 96).rotateX(Math.PI / 2), [x, 4.3, z], { shadow: false })
  b.add('lightCool', new THREE.TorusGeometry(2.6, 0.024, 8, 96).rotateX(Math.PI / 2), [x, 4.255, z], { shadow: false })
  for (const a of [0.4, 2.5, 4.6]) b.cylinder('graphite', [0.008, 0.008, 1.1], [x + Math.cos(a) * 2.6, 4.3, z + Math.sin(a) * 2.6], { shadow: false }, 6)
  // Acoustic timber panelling behind the exhibits
  for (let px = -33.4; px < -12.6; px += 0.3) b.box('walnut', [0.12, 4.6, 0.08], [px, 0.2, -39.8], { shadow: false })
  for (let pz = -39.4; pz < -20.6; pz += 0.3) b.box('walnut', [0.08, 4.6, 0.12], [-33.8, 0.2, pz], { shadow: false })
  const group = b.build()
  const title = sign('Artificial Intelligence Laboratory', 0.44, { color: '#0b1f4d', weight: 600 })
  title.position.set(-23.8, 5.06, -39.8)
  group.add(title)
  return group
}

/** A floor-standing glass display. */
function exhibit(title: string, art: Draw) {
  const b = new Batch()
  b.soft('graphite', [1.75, 0.07, 0.5], [0, 0, 0], 0.025)
  b.soft('graphite', [1.5, 0.55, 0.12], [0, 0.05, 0], 0.03)
  b.box('glowTeal', [1.3, 0.012, 0.012], [0, 0.5, 0.066], { shadow: false })
  b.soft('black', [1.94, 1.94, 0.045], [0, 0.62, 0], 0.02)
  b.ground(2.5, 1.2, [0, 0, 0])
  const group = b.build()
  const display = plane(1.86, 1.86, screenMaterial(560, 560, (ctx, w, h, t) => {
    backdrop(ctx, w, h, '#142a5e', '#0a1226')
    ctx.save()
    ctx.translate(0, 18)
    art(ctx, w, 400, t)
    ctx.restore()
    ctx.fillStyle = '#0a1020'
    ctx.fillRect(0, 438, w, h - 438)
    ctx.fillStyle = INK.gold
    ctx.fillRect(30, 438, 64, 4)
    label(ctx, title, 30, 510, 43, { font: DISPLAY })
  }, { zone: 'ai' }))
  display.position.set(0, 1.59, 0.026)
  group.add(display)
  return group
}

const node = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.fill()
}
const line = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width = 2) => {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
}

/** One small diagram per topic, each showing the actual idea. */
const ART: Record<string, Draw> = {
  // A search tree with the chosen path
  ai: (ctx, w, _h, t) => {
    const pick = Math.floor(t / 1.6) % 4
    const at = (level: number, i: number) => [w / 2 + (i - (2 ** level - 1) / 2) * (w * 0.78) / 2 ** level, 70 + level * 130]
    for (let l = 0; l < 2; l++) for (let i = 0; i < 2 ** l; i++) for (const c of [0, 1]) {
      const on = pick >> (1 - l) === i * 2 + c
      const [a, b] = [at(l, i), at(l + 1, i * 2 + c)]
      line(ctx, a[0], a[1], b[0], b[1], on ? INK.gold : INK.line, on ? 7 : 3)
    }
    for (let l = 0; l < 3; l++) for (let i = 0; i < 2 ** l; i++) {
      const on = l === 0 || pick >> (2 - l) === i
      node(ctx, at(l, i)[0], at(l, i)[1], 23, on ? INK.gold : '#3a5596')
    }
  },
  // Fitting a line to points by reducing error
  ml: (ctx, w, _h, t) => {
    const k = 1 - Math.exp(-(t % 6) * 0.9)
    const rand = seeded(6)
    const y = (x: number) => 330 - (x - 60) * 0.52 * k - 30 * k - (1 - k) * 120
    for (let i = 0; i < 13; i++) {
      const x = 70 + i * 35
      const py = 300 - (x - 60) * 0.52 + (rand() - 0.5) * 90
      line(ctx, x, py, x, y(x), '#cf6a4388', 3)
      node(ctx, x, py, 8, INK.teal)
    }
    line(ctx, 50, y(50), w - 50, y(w - 50), INK.gold, 6)
  },
  // Text appearing one token at a time
  genai: (ctx, _w, _h, t) => {
    const words = ['Learning', 'starts', 'with', 'a', 'question', 'and', 'grows', 'through', 'practice.']
    const shown = Math.floor(t * 1.7) % (words.length + 4)
    let [x, y] = [44, 100]
    ctx.font = `500 40px ${DISPLAY}`
    ctx.textAlign = 'left'
    words.slice(0, shown).forEach((word, i) => {
      const width = ctx.measureText(word).width
      if (x + width > 510) { x = 44; y += 84 }
      ctx.fillStyle = i === shown - 1 ? INK.gold : '#22396f'
      ctx.beginPath(); ctx.roundRect(x - 10, y - 42, width + 20, 60, 8); ctx.fill()
      ctx.fillStyle = i === shown - 1 ? '#0a1020' : INK.text
      ctx.fillText(word, x, y)
      x += width + 32
    })
  },
  // The parts of a good prompt
  prompt: (ctx, w, _h, t) => {
    ['Role', 'Task', 'Context', 'Format'].forEach((part, i) => {
      const on = Math.floor(t / 1.3) % 4 === i
      ctx.fillStyle = on ? INK.gold : '#22396f'
      ctx.beginPath(); ctx.roundRect(40, 34 + i * 92, w - 80, 74, 10); ctx.fill()
      label(ctx, part, 70, 82 + i * 92, 35, { color: on ? '#0a1020' : INK.text, weight: 600 })
      ctx.fillStyle = on ? '#0a102066' : '#ffffff2a'
      ctx.fillRect(250, 64 + i * 92, 180 + ((i * 47) % 60), 12)
    })
  },
  // Trigger, steps and an approval gate
  automation: (ctx, w, _h, t) => {
    const nodes: [number, number, string][] = [[90, 90, 'Form'], [w / 2, 90, 'Check'], [w - 90, 90, 'Draft'], [w - 90, 290, 'Approve'], [w / 2, 290, 'Send'], [90, 290, 'Log']]
    for (let i = 0; i < 5; i++) line(ctx, nodes[i][0], nodes[i][1], nodes[i + 1][0], nodes[i + 1][1], INK.line, 5)
    const p = (t * 0.7) % 5
    const [a, b] = [nodes[Math.floor(p)], nodes[Math.floor(p) + 1]]
    nodes.forEach(([x, y, name], i) => {
      node(ctx, x, y, 41, i <= p ? '#2a7f86' : '#22396f')
      label(ctx, name, x, y + 78, 26, { align: 'center' })
    })
    node(ctx, a[0] + (b[0] - a[0]) * (p % 1), a[1] + (b[1] - a[1]) * (p % 1), 13, INK.gold)
  },
  // Two groups compared, with uncertainty
  data: (ctx, w, _h, t) => {
    const values = [0.46, 0.6, 0.53, 0.76, 0.69, 0.88]
    const grow = Math.min(1, (t % 7) / 1.4)
    line(ctx, 44, 356, w - 44, 356, INK.soft, 2)
    values.forEach((v, i) => {
      const h = v * 290 * grow
      const x = 62 + i * 76
      ctx.fillStyle = i % 2 ? INK.gold : '#3f63b5'
      ctx.fillRect(x, 356 - h, 54, h)
      if (grow === 1) {
        line(ctx, x + 27, 356 - h - 22, x + 27, 356 - h + 22, INK.text, 3)
        line(ctx, x + 16, 356 - h - 22, x + 38, 356 - h - 22, INK.text, 3)
        line(ctx, x + 16, 356 - h + 22, x + 38, 356 - h + 22, INK.text, 3)
      }
    })
  },
  // A filter window sliding over pixels
  vision: (ctx, _w, _h, t) => {
    const n = 10
    const s = 36
    const hot = Math.floor(t * 5) % ((n - 2) * (n - 2))
    const [hx, hy] = [hot % (n - 2), Math.floor(hot / (n - 2))]
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const inside = Math.hypot(x - 4.5, y - 4.5) < 3.6
      const light = inside ? 74 - y * 3 : 20 + ((x * 3 + y * 5) % 4) * 3
      ctx.fillStyle = `hsl(${inside ? 40 : 222} ${inside ? 60 : 40}% ${light}%)`
      ctx.fillRect(100 + x * s, 10 + y * s, s - 2, s - 2)
    }
    ctx.strokeStyle = INK.teal
    ctx.lineWidth = 7
    ctx.strokeRect(100 + hx * s - 2, 10 + hy * s - 2, s * 3 + 2, s * 3 + 2)
  },
  // The cycle of an experiment
  research: (ctx, w, _h, t) => {
    const steps = ['Question', 'Design', 'Test', 'Publish']
    const c: [number, number] = [w / 2, 200]
    ctx.strokeStyle = INK.line
    ctx.lineWidth = 6
    ctx.beginPath(); ctx.arc(...c, 124, 0, 7); ctx.stroke()
    const a = t * 0.8 - Math.PI / 2
    steps.forEach((s, i) => {
      const b = (i / 4) * Math.PI * 2 - Math.PI / 2
      const near = Math.cos(a - b) > 0.72
      const [x, y] = [c[0] + Math.cos(b) * 124 * 1.12, c[1] + Math.sin(b) * 124]
      ctx.fillStyle = near ? INK.gold : '#22396f'
      ctx.beginPath(); ctx.roundRect(x - 78, y - 31, 156, 62, 31); ctx.fill()
      label(ctx, s, x, y + 11, 29, { align: 'center', color: near ? '#0a1020' : INK.text, weight: 600 })
    })
  },
  // Requests filtered at a boundary
  security: (ctx, w, _h, t) => {
    const x0 = w / 2
    line(ctx, x0, 20, x0, 380, INK.gold, 10)
    ctx.fillStyle = INK.bg
    ctx.fillRect(x0 - 8, 168, 16, 64)
    for (let i = 0; i < 7; i++) {
      const p = (t * 0.34 + i / 7) % 1
      const lane = 52 + i * 49
      const allowed = i === 3
      const x = allowed ? 30 + p * (w - 60) : 30 + (p < 0.62 ? p / 0.62 : 1 - ((p - 0.62) / 0.38) * 0.7) * (x0 - 64)
      node(ctx, x, lane, 13, allowed ? INK.teal : INK.clay)
    }
  },
  // Fingerprints of the original and a copy
  forensics: (ctx, w, _h, t) => {
    const changed = Math.floor(t / 2.6) % 2 === 1
    const row = (y: number, name: string, alter: boolean) => {
      label(ctx, name, 44, y - 16, 29, { color: INK.soft })
      for (let i = 0; i < 12; i++) {
        const v = (i * 37 + 11 + (alter ? i * i * 13 + 5 : 0)) % 360
        ctx.fillStyle = `hsl(${alter ? 14 : 182} 52% ${30 + (v % 40)}%)`
        ctx.fillRect(44 + i * 39.5, y, 35, 66)
      }
    }
    row(62, 'Original', false)
    row(212, changed ? 'Copy, one byte changed' : 'Copy', changed)
    label(ctx, changed ? 'Fingerprints differ' : 'Fingerprints match', w / 2, 358, 35, { align: 'center', color: changed ? '#ff9a73' : INK.teal, weight: 600 })
  },
}

/** Nodes and links of a layered network, with signals travelling through it. */
function Network() {
  const { group, pulses, edges } = useMemo(() => {
    const layers = [5, 9, 12, 9, 4]
    const rand = seeded(12)
    const nodes: THREE.Vector3[][] = layers.map((n, l) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + l * 0.5
      const r = 0.22 + n * 0.072
      return new THREE.Vector3(-1.5 + l * 0.75, Math.sin(a) * r * 0.92, Math.cos(a) * r)
    }))
    const edges: [THREE.Vector3, THREE.Vector3][] = []
    for (let l = 0; l < nodes.length - 1; l++) for (const a of nodes[l]) for (const b of nodes[l + 1]) if (rand() < 0.42) edges.push([a, b])
    const points = new THREE.BufferGeometry().setFromPoints(edges.flat())
    const lines = new THREE.LineSegments(points, new THREE.LineBasicMaterial({ color: new THREE.Color('#5d8fd6'), transparent: true, opacity: 0.42 }))
    const balls = instances(new THREE.SphereGeometry(0.052, 20, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, emissive: '#1d4a78', emissiveIntensity: 0.6 }),
      nodes.flatMap((layer, l) => layer.map((p): Placement => ({ at: p.toArray(), color: ['#e6b422', '#7db8e8', '#59c9cb', '#7db8e8', '#e6b422'][l] }))))
    const pulses = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2, 0.9) }), 46)
    pulses.frustumCulled = false
    const group = new THREE.Group()
    group.add(lines, balls, pulses)
    return { group, pulses, edges }
  }, [])
  const matrix = useMemo(() => new THREE.Matrix4(), [])
  const point = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    const { zone, reducedMotion } = useCampus.getState()
    if (reducedMotion || !['ai', 'robotics', 'pathways'].includes(zone)) return
    const t = clock.elapsedTime
    group.rotation.y = t * 0.12
    for (let i = 0; i < pulses.count; i++) {
      const phase = t * 0.55 + i * 0.137
      const [a, b] = edges[(i * 31 + Math.floor(phase) * 17) % edges.length]
      point.copy(a).lerp(b, phase % 1)
      pulses.setMatrixAt(i, matrix.setPosition(point))
    }
    pulses.instanceMatrix.needsUpdate = true
  })
  return <primitive object={group} position={[CENTER[0], 1.95, CENTER[1]]} />
}
