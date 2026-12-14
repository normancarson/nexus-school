import * as THREE from 'three'
import { COLLIDERS, route, zoneAt } from '../world/layout'
import type { SectionId } from '../world/tour'

export type Post = 'court' | 'door' | 'lobby' | 'robotics' | 'ai' | 'pathways' | 'class' | 'admissions' | 'unified' | 'desk'

/** Where the student waits at each stop: in view of the visitor and clear of the furniture. */
export const POSTS: Record<Post, [x: number, z: number]> = {
  court: [12.6, 33.4],
  door: [1.5, 5.4],
  lobby: [2.7, -9.4],
  robotics: [-20, -9],
  ai: [-21.2, -26.8],
  pathways: [-0.2, -30.6],
  class: [18.4, -25],
  admissions: [21.6, -9.6],
  unified: [15.4, -15.35],
  desk: [-1, -10],
}

export const POST_AT: Record<SectionId, Post> = {
  exterior: 'court', entrance: 'door', reception: 'lobby', robotics: 'robotics', ai: 'ai', pathways: 'pathways',
  classroom: 'class', seat: 'class', admissions: 'admissions', unified: 'unified', information: 'desk',
}

/** The student's own chair, next to the one visitors can take. */
export const CHAIR = { x: 19.8, tucked: -26.5, out: -26.04, seated: -26.2 }

type Spot = [number, number]
const SIDE = 0.5
const blocks = (r: (typeof COLLIDERS)[number], x: number, z: number) => x > r[0] - SIDE && x < r[2] + SIDE && z > r[1] - SIDE && z < r[3] + SIDE

/** Passes round the corner of anything that stands between two points. */
function around(a: Spot, b: Spot, depth = 3): Spot[] {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.15)
  for (let i = 1; i < steps; i++) {
    const [x, z] = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps]
    const hit = COLLIDERS.find((r) => blocks(r, x, z) && !blocks(r, ...a) && !blocks(r, ...b))
    if (!hit || !depth) continue
    const out = SIDE + 0.75
    const corners = ([[hit[0] - out, hit[1] - out], [hit[2] + out, hit[1] - out], [hit[2] + out, hit[3] + out], [hit[0] - out, hit[3] + out]] as Spot[])
      .filter(([cx, cz]) => zoneAt(cx, cz) === zoneAt(x, z) && !COLLIDERS.some((r) => blocks(r, cx, cz)))
      .map((c) => [...around(a, c, depth - 1), ...around(c, b, depth - 1).slice(1)])
    const length = (path: Spot[]) => path.reduce((sum, p, k) => sum + (k ? Math.hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1]) : 0), 0)
    return corners.sort((p, q) => length(p) - length(q))[0] ?? [a, b]
  }
  return [a, b]
}

/** A smooth walk between two places, through the doors. */
export function walkway(from: [number, number], to: [number, number]): THREE.CatmullRomCurve3 {
  const [start, end] = [zoneAt(...from), zoneAt(...to)]
  // To class, the way past the academic pathways shows more of the campus
  const past: [number, number] = [5.5, -25]
  const points = end === 'classroom' && (start === 'exterior' || start === 'lobby') ? [...route(from, past), ...route(past, to).slice(1)] : route(from, to)
  // Between the court and the entrance, keep to the paved walk between the pools
  const walk: [number, number][] = [[8.6, 36.2], [4.4, 36], [1.6, 30], [0.6, 12]]
  if (start === 'exterior' && from[1] > 15) points.splice(1, 0, ...walk)
  if (end === 'exterior' && to[1] > 15) points.splice(points.length - 1, 0, ...[...walk].reverse())
  const clear = points.flatMap((p, i) => (i ? around(points[i - 1], p).slice(1) : [p]))
  const clean = clear.filter((p, i) => !i || Math.hypot(p[0] - clear[i - 1][0], p[1] - clear[i - 1][1]) > 0.3)
  if (clean.length < 2) clean.push([to[0] + 0.01, to[1]])
  return new THREE.CatmullRomCurve3(clean.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.28)
}
