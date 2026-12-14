import { useMemo } from 'react'
import * as THREE from 'three'
import { Batch, instances, type Placement } from '../world/batch'
import { DOORS, WALLS, type Vec3, type Wall } from '../world/layout'
import { mats } from '../world/materials'
import { sign } from '../world/screens'

/** Walls, floors, ceilings, facade and roof. Always rendered, so it also shades the interior. */
export function Shell() {
  const shell = useMemo(buildShell, [])
  return <primitive object={shell} />
}

const SILL = 0.16

function buildShell() {
  const b = new Batch()
  const fins: Placement[] = []
  for (const wall of WALLS) buildWall(b, wall, fins)
  for (const door of DOORS.slice(1)) doorFrame(b, door.x, door.z, door.width, door.height, door.along)
  floorsAndCeilings(b)
  facade(b, fins)

  const group = b.build()
  group.add(instances(new THREE.BoxGeometry(0.07, 1, 0.3), mats.wood, fins, true))
  group.add(...signage())
  return group
}

/** Places a wall segment given its range along the wall, whichever way the wall runs. */
function piece(wall: Wall, a: number, b: number, y0: number, y1: number, thickness: number, offset = 0): [Vec3, Vec3] {
  const length = b - a
  const mid = (a + b) / 2
  return wall.along === 'x'
    ? [[length, y1 - y0, thickness], [mid, y0, wall.at + offset]]
    : [[thickness, y1 - y0, length], [wall.at + offset, y0, mid]]
}

function buildWall(b: Batch, wall: Wall, fins: Placement[]) {
  const doors = DOORS.filter((d) => d.along === wall.along && (wall.along === 'x' ? d.z : d.x) === wall.at)
    .map((d) => ({ a: (wall.along === 'x' ? d.x : d.z) - d.width / 2, b: (wall.along === 'x' ? d.x : d.z) + d.width / 2, height: d.height }))
    .filter((d) => d.a >= wall.from && d.b <= wall.to)
    .sort((p, q) => p.a - q.a)
  const portals = wall.along === 'x' && wall.at === -40
  const spans: [number, number][] = []
  let cursor = wall.from
  for (const d of doors) {
    spans.push([cursor, d.a])
    cursor = d.b
  }
  spans.push([cursor, wall.to])

  const opaque = wall.kind === 'solid' || wall.kind === 'brick'
  if (opaque) {
    const material = wall.kind === 'brick' ? 'brick' : portals ? 'concrete' : 'plaster'
    for (const [s, e] of spans) {
      b.box(material, ...piece(wall, s, e, 0, wall.height, 0.3))
      b.box('walnut', ...piece(wall, s, e, 0, 0.12, 0.34), { shadow: false })
    }
    for (const d of doors) b.box(material, ...piece(wall, d.a, d.b, d.height, wall.height, 0.3))
    return
  }

  // Curtain wall: glass, floor track, head rail and mullions
  const outer = wall.kind === 'facade'
  const pane = outer ? 'facadeGlass' : 'glass'
  for (const [s, e] of spans) {
    b.box(pane, ...piece(wall, s, e, SILL, wall.height - 0.12, 0.03), { shadow: false })
    b.box('bronze', ...piece(wall, s, e, 0, SILL, 0.14))
    const count = Math.max(1, Math.round((e - s) / (outer ? 2 : 2.4)))
    for (let i = 0; i <= count; i++) {
      const p = s + ((e - s) * i) / count
      b.box('bronze', ...piece(wall, p - 0.03, p + 0.03, 0, wall.height, 0.14))
    }
    if (!outer) b.box('bronze', ...piece(wall, s, e, 2.8, 2.86, 0.1))
  }
  for (const d of doors) b.box(pane, ...piece(wall, d.a, d.b, d.height + 0.1, wall.height - 0.12, 0.03), { shadow: false })
  b.box('bronze', ...piece(wall, wall.from, wall.to, wall.height - 0.12, wall.height, 0.16))

  if (outer) {
    // Timber sun-shading, denser near the corners
    const out = wall.along === 'x' ? 0.55 : 0.55
    for (let p = wall.from + 0.4; p < wall.to; p += 0.62) {
      const t = Math.abs((p - (wall.from + wall.to) / 2) / ((wall.to - wall.from) / 2))
      if (t < 0.5 && Math.round(p / 0.62) % 2) continue
      fins.push(wall.along === 'x'
        ? { at: [p, 3, wall.at + out], scale: [1, 5, 1] }
        : { at: [wall.at + out, 3, p], rotate: [0, Math.PI / 2, 0], scale: [1, 5, 1] })
    }
    b.box('concrete', ...piece(wall, wall.from, wall.to, 0, 0.5, 0.5, 0.45))
  }
}

function doorFrame(b: Batch, x: number, z: number, width: number, height: number, along: 'x' | 'z') {
  const depth = 0.46
  const jamb = 0.1
  for (const side of [-1, 1]) {
    const offset = side * (width / 2 + jamb / 2 - 0.02)
    if (along === 'x') b.box('walnut', [jamb, height, depth], [x + offset, 0, z])
    else b.box('walnut', [depth, height, jamb], [x, 0, z + offset])
  }
  if (along === 'x') b.box('walnut', [width + jamb * 2, jamb, depth], [x, height, z])
  else b.box('walnut', [depth, jamb, width + jamb * 2], [x, height, z])
  if (along === 'x') b.box('lightWarm', [width - 0.3, 0.015, 0.05], [x, height - 0.02, z], { shadow: false })
  else b.box('lightWarm', [0.05, 0.015, width - 0.3], [x, height - 0.02, z], { shadow: false })
}

function floorsAndCeilings(b: Batch) {
  const floor = (m: 'terrazzo' | 'resin' | 'carpet' | 'wood', x: number, z: number, w: number, d: number) =>
    b.box(m, [w, 0.2, d], [x, -0.2, z], { shadow: false })
  floor('terrazzo', 0, -20, 24, 40)
  floor('resin', -23, -20, 22, 40)
  floor('carpet', 23, -30, 22, 20)
  floor('wood', 23, -10, 22, 20)
  // Threshold strips hide the change of flooring
  b.box('gold', [0.06, 0.008, 2.8], [-12, 0, -30], { shadow: false })
  b.box('gold', [0.06, 0.008, 2.8], [-12, 0, -6], { shadow: false })
  b.box('gold', [0.06, 0.008, 2.8], [12, 0, -6], { shadow: false })
  b.box('gold', [0.06, 0.008, 2.6], [12, 0, -24], { shadow: false })

  // Ceilings
  b.box('plaster', [22, 0.4, 40], [-23, 5.4, -20])
  b.box('plaster', [22, 0.4, 40], [23, 5.4, -20])
  b.box('plaster', [24, 0.4, 20], [0, 5.4, -30])
  b.box('plaster', [24, 0.5, 20.6], [0, 8, -9.9])
  // Lobby timber ceiling battens
  for (let x = -11.4; x <= 11.4; x += 0.6) b.box('wood', [0.09, 0.24, 18.6], [x, 7.62, -10], { shadow: false })
  for (const x of [-8.1, -2.7, 2.7, 8.1]) b.box('lightWarm', [0.12, 0.03, 17], [x, 7.6, -10], { shadow: false })

  // Linear lights in the side rooms
  for (const x of [-30, -25.4, -20.8, -16.2]) for (const z of [-10, -30]) strip(b, x, z, z === -10 ? 'lightCool' : 'lightCool')
  for (const x of [16.5, 23, 29.5]) for (const z of [-10, -30]) strip(b, x, z, 'lightWarm')
  for (const x of [-7.5, 0, 7.5]) strip(b, x, -29.5, 'lightWarm')
}

function strip(b: Batch, x: number, z: number, light: 'lightWarm' | 'lightCool') {
  b.box('graphite', [0.22, 0.1, 14.2], [x, 5.28, z], { shadow: false })
  b.box(light, [0.13, 0.02, 14], [x, 5.265, z], { shadow: false })
}

function facade(b: Batch, fins: Placement[]) {
  // Ground-floor roof slabs and parapets
  b.box('concrete', [22.8, 0.9, 41.4], [-23.1, 5.8, -20])
  b.box('concrete', [22.8, 0.9, 41.4], [23.1, 5.8, -20])
  b.box('concrete', [24, 0.9, 20.6], [0, 5.8, -30.4])

  // Recessed clerestory between the base and the upper floors
  b.box('darkGlass', [11.6, 1.8, 28], [-18.2, 6.7, -16.5])
  b.box('darkGlass', [3.8, 1.8, 28], [14.1, 6.7, -16.5])
  b.box('darkGlass', [24, 1.8, 9], [0, 6.7, -25.6])
  for (const x of [-12.2, 12.2]) b.box('concrete', [0.3, 2.9, 20.4], [x, 5.6, -10])

  // Upper floors: a long bar cantilevered over the entrance
  const [cx, w, z0, z1, y0, y1] = [-5, 46, 4.2, -28, 8.5, 15.2]
  const depth = z0 - z1
  const cz = (z0 + z1) / 2
  b.box('concrete', [w, 0.6, depth], [cx, y0, cz])
  b.box('concrete', [w, 0.7, depth], [cx, y1, cz])
  b.box('concrete', [w - 0.8, 0.35, depth - 0.8], [cx, 11.7, cz])
  b.box('darkGlass', [w - 1.6, y1 - y0, depth - 1.6], [cx, y0, cz])
  b.box('brick', [0.7, y1 - y0, depth], [cx - w / 2 + 0.35, y0, cz])
  b.box('imigongo', [9, y1 - y0 - 0.6, 0.5], [cx + w / 2 - 4.5, y0 + 0.6, z0 - 0.35])
  b.box('imigongo', [0.5, y1 - y0 - 0.6, 12], [cx + w / 2 - 0.25, y0 + 0.6, z0 - 6.2])
  b.box('concrete', [0.5, y1 - y0, depth - 12], [cx + w / 2 - 0.25, y0, z0 - 12 - (depth - 12) / 2])
  // Warm rooms behind the upper glass
  const rand = [0.2, 0.9, 0.5, 0.7, 0.1, 0.8, 0.35, 0.95, 0.6, 0.15, 0.75, 0.45]
  for (let i = 0; i < 12; i++) {
    const x = cx - w / 2 + 2.6 + i * 3
    if (rand[i] > 0.3) b.box('glowGold', [2.4, 0.05, 0.05], [x, 11.5, z0 - 0.78], { shadow: false })
    if (rand[(i + 5) % 12] > 0.4) b.box('glowGold', [2.4, 0.05, 0.05], [x, 14.9, z0 - 0.78], { shadow: false })
  }
  for (let x = cx - w / 2 + 1.1; x < cx + w / 2 - 9.3; x += 0.46) {
    const gap = Math.sin(x * 0.55) * 0.5 + 0.5
    if (gap < 0.42 && Math.round(x / 0.46) % 2) continue
    fins.push({ at: [x, 12.1, z0 - 0.1], scale: [1, 6.1, 1.1] })
  }
  // Timber soffit over the arrival court
  b.box('wood', [w - 0.6, 0.08, 5.2], [cx, y0 - 0.08, 1.7])
  for (const x of [-9, -3, 3, 9]) b.cylinder('lightWarm', [0.1, 0.1, 0.02], [x, y0 - 0.1, 2.4], { shadow: false })
  // Columns carrying the cantilever
  for (const x of [-20, -8.6, 8.6, 15.4]) b.cylinder('concrete', [0.3, 0.34, 8.5], [x, 0, 3], {}, 32)

  // Entrance portal
  b.box('walnut', [0.35, 3.75, 1.5], [-2.35, 0, 0.35])
  b.box('walnut', [0.35, 3.75, 1.5], [2.35, 0, 0.35])
  b.box('walnut', [5.05, 0.35, 1.5], [0, 3.4, 0.35])
  b.box('lightWarm', [4.2, 0.03, 0.08], [0, 3.37, 0.75], { shadow: false })
}

/** Solid letters for the facade, cut from simple outlines. */
export function letters(height: number, depth: number) {
  const stroke = height * 0.2
  const width = height * 0.78
  const bar = (x: number) => {
    const s = new THREE.Shape()
    s.moveTo(x, 0); s.lineTo(x + stroke, 0); s.lineTo(x + stroke, height); s.lineTo(x, height)
    return s
  }
  const n = new THREE.Shape()
  const k = stroke * 1.25
  for (const [x, y] of [[0, 0], [stroke, 0], [stroke, height - k * 1.1], [width - k, 0], [width, 0], [width, height], [width - stroke, height], [width - stroke, k * 1.1], [k, height], [0, height]]) {
    if (x === 0 && y === 0) n.moveTo(0, 0)
    else n.lineTo(x, y)
  }
  const t = new THREE.Shape()
  const tw = width * 0.95
  for (const [i, [x, y]] of [[tw / 2 - stroke / 2, 0], [tw / 2 + stroke / 2, 0], [tw / 2 + stroke / 2, height - stroke], [tw, height - stroke], [tw, height], [0, height], [0, height - stroke], [tw / 2 - stroke / 2, height - stroke]].entries()) {
    if (i) t.lineTo(x, y)
    else t.moveTo(x, y)
  }
  const gap = height * 0.24
  const group = new THREE.Group()
  let x = 0
  for (const [shape, w] of [[n, width], [bar(0), stroke], [bar(0), stroke], [t, tw]] as const) {
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), mats.gold)
    mesh.position.x = x
    mesh.castShadow = true
    group.add(mesh)
    x += w + gap
  }
  group.children.forEach((c) => (c.position.x -= (x - gap) / 2))
  return group
}

function signage() {
  const big = letters(1.5, 0.22)
  big.position.set(-13, 9.35, 4.45)
  // A dark band behind the letters keeps them legible against the timber fins
  const band = new THREE.Mesh(new THREE.BoxGeometry(20.5, 2.5, 0.12), mats.darkGlass)
  band.position.set(-16.6, 10.1, 4.36)
  const name = sign('Nexus Institute of Innovation & Technology', 0.74)
  name.position.set(-20.6, 10.1, 4.43)
  big.position.x = -9.6
  const over = sign('Innovate. Connect. Transform.', 0.34, { color: '#f3d48a' })
  over.position.set(0, 3.575, 1.12)
  return [band, big, name, over]
}
