/**
 * Floor plan, in metres. The entrance faces +z and the visitor walks towards -z.
 *
 *      ┌──────────┬──portals──┬──────────┐  z = -40
 *      │  AI lab  │ pathways  │ classroom│
 *      ├──────────┼───────────┼──────────┤  z = -20
 *      │ robotics │   lobby   │admissions│
 *      └──────────┴──[door]───┴──────────┘  z = 0
 *    x=-34       -12         12         34
 */
export type Vec3 = [number, number, number]
export type ZoneId = 'exterior' | 'lobby' | 'robotics' | 'ai' | 'pathways' | 'classroom' | 'admissions'

export interface Room {
  id: ZoneId
  x: [number, number]
  z: [number, number]
  height: number
}

export const ROOMS: Room[] = [
  { id: 'lobby', x: [-12, 12], z: [-20, 0], height: 8 },
  { id: 'robotics', x: [-34, -12], z: [-20, 0], height: 5.4 },
  { id: 'ai', x: [-34, -12], z: [-40, -20], height: 5.4 },
  { id: 'pathways', x: [-12, 12], z: [-40, -20], height: 5.4 },
  { id: 'classroom', x: [12, 34], z: [-40, -20], height: 5.4 },
  { id: 'admissions', x: [12, 34], z: [-20, 0], height: 5.4 },
]

/** Zones that can be seen from each zone; everything else is not rendered. */
export const VISIBLE_FROM: Record<ZoneId, ZoneId[]> = {
  exterior: ['exterior', 'lobby', 'robotics', 'admissions'],
  lobby: ['lobby', 'exterior', 'robotics', 'admissions', 'pathways'],
  robotics: ['robotics', 'lobby', 'ai', 'exterior'],
  ai: ['ai', 'robotics', 'pathways'],
  pathways: ['pathways', 'ai', 'lobby', 'classroom'],
  classroom: ['classroom', 'pathways', 'admissions', 'exterior'],
  admissions: ['admissions', 'classroom', 'lobby', 'exterior'],
}

export function zoneAt(x: number, z: number): ZoneId {
  const room = ROOMS.find((r) => x >= r.x[0] && x < r.x[1] && z >= r.z[0] && z < r.z[1])
  return room?.id ?? 'exterior'
}

export interface Door {
  between: [ZoneId, ZoneId]
  x: number
  z: number
  width: number
  height: number
  /** Axis the wall runs along. */
  along: 'x' | 'z'
}

export const DOORS: Door[] = [
  { between: ['exterior', 'lobby'], x: 0, z: 0, width: 4, height: 3.2, along: 'x' },
  { between: ['lobby', 'robotics'], x: -12, z: -6, width: 2.8, height: 2.8, along: 'z' },
  { between: ['lobby', 'admissions'], x: 12, z: -6, width: 2.8, height: 2.8, along: 'z' },
  { between: ['lobby', 'pathways'], x: 9, z: -20, width: 2.6, height: 2.8, along: 'x' },
  { between: ['robotics', 'ai'], x: -23, z: -20, width: 2.8, height: 2.8, along: 'x' },
  { between: ['ai', 'pathways'], x: -12, z: -30, width: 2.8, height: 2.8, along: 'z' },
  { between: ['pathways', 'classroom'], x: 12, z: -24, width: 2.6, height: 2.8, along: 'z' },
  { between: ['classroom', 'admissions'], x: 23, z: -20, width: 2.6, height: 2.8, along: 'x' },
]

export type WallKind = 'solid' | 'glass' | 'facade' | 'brick'
export interface Wall {
  along: 'x' | 'z'
  at: number
  from: number
  to: number
  height: number
  kind: WallKind
}

export const WALLS: Wall[] = [
  { along: 'x', at: 0, from: -12, to: 12, height: 8, kind: 'glass' },
  { along: 'x', at: 0, from: -34, to: -12, height: 5.4, kind: 'facade' },
  { along: 'x', at: 0, from: 12, to: 34, height: 5.4, kind: 'facade' },
  { along: 'z', at: -34, from: -40, to: 0, height: 5.4, kind: 'brick' },
  { along: 'z', at: 34, from: -20, to: 0, height: 5.4, kind: 'brick' },
  { along: 'z', at: 34, from: -40, to: -20, height: 5.4, kind: 'facade' },
  { along: 'z', at: -12, from: -20, to: 0, height: 5.4, kind: 'glass' },
  { along: 'z', at: 12, from: -20, to: 0, height: 5.4, kind: 'solid' },
  { along: 'z', at: -12, from: -40, to: -20, height: 5.4, kind: 'solid' },
  { along: 'z', at: 12, from: -40, to: -20, height: 5.4, kind: 'solid' },
  { along: 'x', at: -20, from: -34, to: -12, height: 5.4, kind: 'glass' },
  { along: 'x', at: -20, from: -12, to: 12, height: 8, kind: 'solid' },
  { along: 'x', at: -20, from: 12, to: 34, height: 5.4, kind: 'solid' },
  { along: 'x', at: -40, from: -34, to: -12, height: 5.4, kind: 'solid' },
  { along: 'x', at: -40, from: 12, to: 34, height: 5.4, kind: 'solid' },
]

/** Rectangles the visitor cannot walk into: [minX, minZ, maxX, maxZ]. */
export type Rect = [number, number, number, number]

const WALL_HALF = 0.15

function wallRects(include: (wall: Wall) => boolean = () => true): Rect[] {
  const rects: Rect[] = []
  for (const wall of WALLS.filter(include)) {
    const gaps = DOORS.filter((d) => d.along === wall.along && (wall.along === 'x' ? d.z : d.x) === wall.at)
      .map((d) => [(wall.along === 'x' ? d.x : d.z) - d.width / 2, (wall.along === 'x' ? d.x : d.z) + d.width / 2])
      .filter(([a, b]) => a >= wall.from && b <= wall.to)
      .sort((a, b) => a[0] - b[0])
    let cursor = wall.from
    for (const [a, b] of [...gaps, [wall.to, wall.to]]) {
      if (a > cursor) {
        rects.push(
          wall.along === 'x'
            ? [cursor, wall.at - WALL_HALF, a, wall.at + WALL_HALF]
            : [wall.at - WALL_HALF, cursor, wall.at + WALL_HALF, a],
        )
      }
      cursor = b
    }
  }
  return rects
}

const FURNITURE: Rect[] = [
  [-4, -40.2, 4, -39.6], [-12, -40.2, 12, -39.9], // portal fronts
  [-3.6, -16.4, 3.6, -13.2], // reception desk
  [-9.6, -12.6, -6.4, -9.6], [6.2, -12.6, 9.8, -9.6], // lobby seating
  [-29.4, -12.4, -23.6, -6.6], // main robot cell
  [-32.6, -17.4, -29, -13.8], // humanoid stage
  [-34, -6.5, -32.6, -0.6], // benches
  [-26.2, -33.2, -21.8, -28.8], // neural network table
  [-9.5, -34.4, -6.5, -32.8], [-1.5, -33.4, 1.5, -31.8], [6.5, -34.4, 9.5, -32.8], // corridor benches and planters
  [15.6, -35.2, 30.4, -33.6], [15.6, -32.7, 30.4, -31.1], [15.6, -30.2, 30.4, -28.6], [15.6, -27.7, 21.6, -25.9], [24.4, -27.7, 30.4, -25.9],
  [26.6, -38.4, 30.4, -36.4], // lecturer
  [21.8, -7.6, 28.2, -4.8], // admissions desk
  [12, -16.2, 14.6, -11.6], // NIIT Unified terminal
  [30, -14.6, 32, -12.6], // scholarships kiosk
]

export const COLLIDERS: Rect[] = [...wallRects(), ...FURNITURE]
const GROUNDS: Rect = [-38, -40.4, 38, 46]

const RADIUS = 0.35
export const isBlocked = (x: number, z: number) =>
  x < GROUNDS[0] || x > GROUNDS[2] || z < GROUNDS[1] || z > GROUNDS[3] ||
  COLLIDERS.some((r) => x > r[0] - RADIUS && x < r[2] + RADIUS && z > r[1] - RADIUS && z < r[3] + RADIUS)

/** Moves with sliding along obstacles. */
export function walk(x: number, z: number, dx: number, dz: number): [number, number] {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2))
  for (let i = 0; i < steps; i++) {
    if (!isBlocked(x + dx / steps, z)) x += dx / steps
    if (!isBlocked(x, z + dz / steps)) z += dz / steps
  }
  return [x, z]
}

/** A clear spot in each zone used when routing between rooms. */
const HUBS: Record<ZoneId, [number, number]> = {
  exterior: [0, 9],
  lobby: [0, -7],
  robotics: [-20.5, -6],
  ai: [-18.5, -27],
  pathways: [3, -25.5],
  classroom: [18, -23],
  admissions: [20, -10],
}

/** Walkable route through doorways from one point to another, including both ends. */
export function route(from: [number, number], to: [number, number]): [number, number][] {
  const start = zoneAt(...from)
  const goal = zoneAt(...to)
  const previous = new Map<ZoneId, { zone: ZoneId; door: Door } | null>([[start, null]])
  const queue: ZoneId[] = [start]
  while (queue.length && !previous.has(goal)) {
    const zone = queue.shift()!
    for (const door of DOORS) {
      if (!door.between.includes(zone)) continue
      const next = door.between[0] === zone ? door.between[1] : door.between[0]
      if (previous.has(next)) continue
      previous.set(next, { zone, door })
      queue.push(next)
    }
  }
  const points: [number, number][] = [to]
  for (let zone = goal; zone !== start; ) {
    const { zone: before, door } = previous.get(zone)!
    points.unshift([door.x, door.z])
    if (before !== start) points.unshift(HUBS[before])
    zone = before
  }
  points.unshift(from)
  return points
}

const OPAQUE: Rect[] = wallRects((wall) => wall.kind !== 'glass')
const SOLID: Rect[] = wallRects()

/** Distance along a segment (0 to 1) at which it first meets a wall, or 1 if it is clear. */
export function wallAlong(x0: number, z0: number, x1: number, z1: number, throughGlass = false): number {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.12)
  const rects = throughGlass ? OPAQUE : SOLID
  for (let i = 1; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n
    const z = z0 + ((z1 - z0) * i) / n
    if (rects.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3])) return i / n
  }
  return 1
}
