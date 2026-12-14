import { useMemo } from 'react'
import * as THREE from 'three'
import { CARRIER_LOOP, Carrier, Clickable, LabHumanoid, RoboticArm } from '../robots/Robots'
import { useCampus } from '../store'
import { Batch } from '../world/batch'
import { backdrop, DISPLAY, INK, label, plane, screenMaterial, sign } from '../world/screens'

const CELL: [number, number] = [-26.5, -9.5]
const STATIONS = [-30.6, -27.8, -25]

export function RoboticsLab() {
  const room = useMemo(buildLab, [])
  const open = useCampus((s) => s.open)
  const wall = useMemo(controlWall, [])
  return (
    <group>
      <primitive object={room} />
      <RoboticArm position={[CELL[0], 0.5, CELL[1]]} always />
      <RoboticArm position={[-19, 0.86, -17.9]} rotation={[0, 0, 0]} offset={9} />
      <LabHumanoid position={[-30.8, 0.24, -15.6]} rotation={[0, 0.85, 0]} />
      <Carrier />
      <Clickable position={[-33.78, 2.7, -9.6]} rotation={[0, Math.PI / 2, 0]} onSelect={() => open({ kind: 'topic', id: 'automation' })}>
        <primitive object={wall} />
      </Clickable>
    </group>
  )
}

function buildLab() {
  const b = new Batch()
  const [cx, cz] = CELL

  // Main cell: plinth, work tables and a low glass guard
  b.soft('white', [5.4, 0.2, 5.4], [cx, 0, cz], 0.04)
  b.box('glowTeal', [5.42, 0.02, 5.42], [cx, 0.07, cz], { shadow: false })
  b.cylinder('graphite', [0.46, 0.52, 0.3], [cx, 0.2, cz], {}, 40)
  for (const side of [-1, 1]) {
    b.soft('steel', [0.72, 0.05, 1.5], [cx + side * 1.1, 0.445, cz], 0.02)
    b.soft('graphite', [0.6, 0.25, 1.3], [cx + side * 1.1, 0.2, cz], 0.03)
    b.box('glass', [0.02, 1, 5], [cx + side * 2.55, 0.2, cz], { shadow: false })
    b.box('bronze', [0.05, 0.05, 5], [cx + side * 2.55, 1.2, cz])
    b.box('glass', [5, 1, 0.02], [cx, 0.2, cz + side * 2.55], { shadow: false })
    b.box('bronze', [5, 0.05, 0.05], [cx, 1.2, cz + side * 2.55])
    for (const s of [-1, 1]) b.box('bronze', [0.06, 1.05, 0.06], [cx + side * 2.55, 0.2, cz + s * 2.55])
  }

  // Overhead gantry with sensors
  for (const x of [cx - 2.9, cx + 2.9]) b.soft('graphite', [0.16, 4.5, 0.16], [x, 0, cz - 2.75], 0.03).soft('graphite', [0.16, 0.2, 3], [x, 4.3, cz - 1.4], 0.03)
  b.soft('graphite', [6, 0.2, 0.2], [cx, 4.3, cz], 0.03)
  for (const x of [-1.6, 0, 1.6]) {
    b.cylinder('steel', [0.02, 0.02, 0.35], [cx + x, 3.95, cz], {}, 10)
    b.soft('black', [0.22, 0.12, 0.3], [cx + x, 3.85, cz], 0.03)
    b.cylinder('glowTeal', [0.03, 0.03, 0.01], [cx + x, 3.842, cz + 0.08], { shadow: false })
  }

  // Guide line for the carrier robot
  const curve = new THREE.CatmullRomCurve3(CARRIER_LOOP.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.35)
  const points = curve.getSpacedPoints(160)
  for (let i = 0; i < 160; i++) {
    const [p, q] = [points[i], points[i + 1]]
    b.box('gold', [0.07, 0.006, p.distanceTo(q) + 0.01], [(p.x + q.x) / 2, 0.001, (p.z + q.z) / 2], { rotate: [0, Math.atan2(q.x - p.x, q.z - p.z), 0], shadow: false })
  }

  // Humanoid demonstration stage
  b.cylinder('white', [1.6, 1.7, 0.22], [-30.8, 0, -15.6], {}, 64)
  b.add('glowGold', new THREE.TorusGeometry(1.655, 0.014, 8, 96).rotateX(Math.PI / 2), [-30.8, 0.1, -15.6], { shadow: false })
  b.ground(4.6, 4.6, [-30.8, 0, -15.6])

  // Second, smaller arm on a bench by the glass to the AI lab
  bench(b, -19, -18.3, 3.2, 0)
  b.soft('steel', [0.5, 0.04, 1.1], [-17.9, 0.82, -17.8], 0.01)
  b.soft('steel', [0.5, 0.04, 1.1], [-20.1, 0.82, -17.8], 0.01)

  // Workbenches with assemblies along the west wall, workstations along the window
  bench(b, -33.2, -3.4, 5, Math.PI / 2)
  assemblies(b)
  for (const x of STATIONS) workstation(b, x, -1.15, Math.PI)
  shelving(b, -14.2, -19.45)
  shelving(b, -16.4, -19.45, true)

  const group = b.build()
  const title = sign('Innovation and Robotics Laboratory', 0.34)
  title.position.set(-33.8, 4.75, -9.6)
  title.rotation.y = Math.PI / 2
  group.add(title)
  // Workstation displays
  const code = screenMaterial(512, 300, jointPlot, { zone: 'robotics' })
  for (const x of STATIONS) {
    const display = plane(0.82, 0.47, code)
    display.position.set(x, 1.205, -0.95)
    display.rotation.y = Math.PI
    group.add(display)
  }
  return group
}

export function bench(b: Batch, x: number, z: number, length: number, turn: number) {
  const [w, d] = turn ? [0.9, length] : [length, 0.9]
  b.soft('wood', [w, 0.06, d], [x, 0.8, z], 0.012)
  for (const s of [-1, 1]) {
    const at: [number, number, number] = turn ? [x, 0, z + s * (length / 2 - 0.3)] : [x + s * (length / 2 - 0.3), 0, z]
    b.soft('graphite', turn ? [0.8, 0.8, 0.08] : [0.08, 0.8, 0.8], at, 0.015)
  }
  b.soft('navy', turn ? [0.6, 0.55, 0.5] : [0.5, 0.55, 0.6], turn ? [x, 0.22, z] : [x, 0.22, z], 0.02)
  b.ground(w + 0.7, d + 0.7, [x, 0, z])
}

/** Desk, monitor, keyboard and stool. `turn` is the direction the person faces (0 = -z). */
export function workstation(b: Batch, x: number, z: number, turn: number) {
  const f = Math.cos(turn) // 1 faces -z, -1 faces +z
  b.soft('wood', [1.6, 0.04, 0.75], [x, 0.72, z], 0.012)
  for (const s of [-1, 1]) b.soft('graphite', [0.05, 0.72, 0.66], [x + s * 0.74, 0, z], 0.012)
  b.soft('black', [0.88, 0.53, 0.03], [x, 0.94, z - f * 0.22], 0.012)
  b.soft('steel', [0.05, 0.28, 0.03], [x, 0.76, z - f * 0.25], 0.01)
  b.soft('steel', [0.26, 0.012, 0.18], [x, 0.76, z - f * 0.22], 0.005)
  b.soft('graphite', [0.44, 0.018, 0.14], [x, 0.76, z + f * 0.14], 0.006)
  b.soft('graphite', [0.06, 0.025, 0.1], [x + 0.33, 0.76, z + f * 0.14], 0.01)
  b.cylinder('fabricBlue', [0.2, 0.19, 0.08], [x, 0.46, z + f * 0.72], {}, 28)
  b.cylinder('steel', [0.02, 0.02, 0.42], [x, 0.04, z + f * 0.72], {}, 12)
  b.cylinder('graphite', [0.05, 0.24, 0.04], [x, 0, z + f * 0.72], {}, 28)
  b.ground(2.1, 2, [x, 0, z + f * 0.25])
}

/** Gear train, motor and circuit boards laid out for study. */
function assemblies(b: Batch) {
  const gear = (r: number, teeth: number, x: number, y: number, z: number, m: 'gold' | 'steel' | 'bronze') => {
    b.cylinder(m, [r, r, 0.05], [x, y, z], {}, 40)
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2
      b.add(m, new THREE.BoxGeometry(0.035, 0.05, 0.045), [x + Math.sin(a) * (r + 0.012), y + 0.025, z + Math.cos(a) * (r + 0.012)], { rotate: [0, a, 0] })
    }
    b.cylinder('graphite', [0.028, 0.028, 0.1], [x, y, z], {}, 16)
  }
  gear(0.17, 22, -33.2, 0.87, -1.9, 'gold')
  gear(0.1, 14, -33.05, 0.87, -2.2, 'steel')
  gear(0.13, 18, -33.28, 0.87, -2.42, 'bronze')
  for (const [i, z] of [-3.3, -3.75].entries()) {
    b.soft('navy', [0.34, 0.015, 0.28], [-33.15, 0.862, z], 0.004)
    b.soft('black', [0.1, 0.018, 0.1], [-33.15, 0.876, z], 0.004)
    for (let k = 0; k < 5; k++) b.box('gold', [0.02, 0.014, 0.05], [-33.28 + k * 0.045, 0.876, z + 0.1], { shadow: false })
    b.box(i ? 'glowTeal' : 'glowGold', [0.012, 0.012, 0.012], [-33.02, 0.88, z - 0.1], { shadow: false })
  }
  b.cylinder('steel', [0.09, 0.09, 0.26], [-33.2, 0.95, -4.6], { rotate: [Math.PI / 2, 0, 0] }, 28)
  b.cylinder('graphite', [0.02, 0.02, 0.16], [-33.2, 0.95, -4.36], { rotate: [Math.PI / 2, 0, 0] }, 12)
  b.soft('graphite', [0.3, 0.3, 0.3], [-33.2, 0.86, -5.3], 0.03)
}

function shelving(b: Batch, x: number, z: number, short = false) {
  const h = short ? 1.6 : 2.2
  for (const s of [-1, 1]) b.soft('graphite', [0.05, h, 0.5], [x + s * 0.95, 0, z], 0.01)
  for (let y = 0.1; y < h; y += 0.52) {
    b.soft('wood', [1.9, 0.035, 0.5], [x, y, z], 0.008)
    const kinds = ['navy', 'clay', 'white', 'graphite', 'fabric'] as const
    for (let k = 0; k < 4; k++) {
      const height = 0.18 + ((k * 7 + Math.round(y * 10)) % 3) * 0.07
      b.soft(kinds[(k + Math.round(y * 10)) % 5], [0.36, height, 0.36], [x - 0.68 + k * 0.45, y + 0.035, z], 0.015)
    }
  }
  b.ground(2.5, 1.2, [x, 0, z])
}

function jointPlot(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  backdrop(ctx, w, h)
  label(ctx, 'Simulated joint angles', 24, 40, 22, { color: INK.soft })
  const colors = [INK.gold, INK.teal, INK.clay]
  colors.forEach((color, k) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 3.5
    ctx.beginPath()
    for (let x = 24; x <= w - 24; x += 6) {
      const p = x / 70 + t * 0.9
      const y = h * 0.58 + Math.sin(p * (1 + k * 0.35) + k * 2) * 46 + Math.sin(p * 2.3 + k) * 18
      if (x === 24) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  })
}

function controlWall() {
  const group = new THREE.Group()
  group.add(new Batch().soft('black', [6.2, 3.2, 0.1], [0, -1.6, 0], 0.03).build())
  const display = plane(6.06, 3.06, screenMaterial(1212, 612, (ctx, w, h, t) => {
    backdrop(ctx, w, h)
    label(ctx, 'How a robot moves', 48, 84, 52, { font: DISPLAY })
    label(ctx, 'Illustration', w - 48, 80, 24, { color: INK.soft, align: 'right' })
    // Two-link arm solved live in the drawing, tracing a circle
    const base: [number, number] = [300, 520]
    const target = [430 + Math.cos(t * 0.8) * 90, 300 + Math.sin(t * 0.8) * 80]
    const [dx, dy] = [target[0] - base[0], base[1] - target[1]]
    const L = 185
    const d = Math.min(Math.hypot(dx, dy), L * 2 - 1)
    const a = Math.atan2(dy, dx) + Math.acos(d / (2 * L))
    const elbow = [base[0] + Math.cos(a) * L, base[1] - Math.sin(a) * L]
    ctx.strokeStyle = INK.line
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.ellipse(430, 300, 90, 80, 0, 0, 7); ctx.stroke()
    ctx.strokeStyle = INK.text
    ctx.lineWidth = 20
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(...base); ctx.lineTo(elbow[0], elbow[1]); ctx.lineTo(target[0], target[1]); ctx.stroke()
    ctx.lineCap = 'butt'
    for (const [x, y, c] of [[...base, INK.gold], [elbow[0], elbow[1], INK.gold], [target[0], target[1], INK.teal]] as const) {
      ctx.fillStyle = c
      ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill()
    }
    const steps = ['Sense where the part is', 'Plan a path to reach it', 'Solve the angle of each joint', 'Move, measure and correct']
    const active = Math.floor(t / 2.2) % 4
    steps.forEach((s, i) => {
      const y = 190 + i * 96
      ctx.fillStyle = i === active ? INK.gold : INK.line
      ctx.beginPath(); ctx.arc(708, y - 12, 23, 0, 7); ctx.fill()
      label(ctx, String(i + 1), 708, y - 2, 27, { color: i === active ? '#0a1020' : INK.text, align: 'center', weight: 700 })
      label(ctx, s, 754, y, 31, { color: i === active ? INK.text : INK.soft })
    })
  }, { zone: 'robotics' }))
  display.position.z = 0.06
  group.add(display)
  return group
}
