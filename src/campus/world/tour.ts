import type { Vec3 } from './layout'

export type SectionId =
  | 'exterior' | 'entrance' | 'reception' | 'robotics' | 'ai' | 'pathways'
  | 'classroom' | 'seat' | 'admissions' | 'unified' | 'information'

export const SEAT_EYE: Vec3 = [23, 1.24, -26.15]
export const SEAT_LOOK: Vec3 = [23, 2.1, -39.7]

interface Waypoint {
  at: Vec3
  look: Vec3
  stop?: SectionId
}

export const WAYPOINTS: Waypoint[] = [
  { at: [15, 2.6, 41], look: [-3, 6.2, 0], stop: 'exterior' },
  { at: [4.5, 2.1, 25], look: [0, 5, 0] },
  { at: [0, 1.75, 11], look: [0, 2.9, -8], stop: 'entrance' },
  { at: [0, 1.7, 0.5], look: [0, 2.6, -16] },
  { at: [1.6, 1.75, -5.4], look: [-0.6, 2.5, -19], stop: 'reception' },
  { at: [-6.5, 1.7, -5.8], look: [-19, 1.8, -8] },
  { at: [-12, 1.7, -6], look: [-24, 1.6, -9] },
  { at: [-17.6, 1.85, -5], look: [-28, 1.3, -11.5], stop: 'robotics' },
  { at: [-21.4, 1.7, -14], look: [-23, 1.7, -27] },
  { at: [-23, 1.7, -20], look: [-23.4, 1.7, -31] },
  { at: [-22.6, 1.85, -22.6], look: [-24, 1.7, -33], stop: 'ai' },
  { at: [-17.8, 1.7, -27.8], look: [-8, 1.7, -32] },
  { at: [-12, 1.7, -30], look: [-1, 1.8, -36] },
  { at: [-3.5, 1.75, -26], look: [0, 1.9, -40], stop: 'pathways' },
  { at: [5.5, 1.7, -24.2], look: [16, 1.7, -26] },
  { at: [12, 1.7, -24], look: [22, 1.6, -30] },
  { at: [15.4, 1.95, -22.9], look: [24, 1.5, -37], stop: 'classroom' },
  { at: [20.6, 1.7, -24.2], look: [23, 1.8, -39] },
  { at: SEAT_EYE, look: SEAT_LOOK, stop: 'seat' },
  { at: [23, 1.65, -23.6], look: [32, 1.7, -24] },
  { at: [23, 1.7, -20], look: [23.5, 1.6, -8] },
  { at: [21.6, 1.8, -14.8], look: [25.6, 1.4, -5], stop: 'admissions' },
  { at: [18.6, 1.7, -13.9], look: [12.5, 1.9, -13.9], stop: 'unified' },
  { at: [15.5, 1.7, -8.2], look: [6, 1.8, -5] },
  { at: [12, 1.7, -6], look: [0, 2, -10] },
  { at: [2.6, 1.8, -7.4], look: [-8, 2.3, -19], stop: 'information' },
]

/** Scroll distances are measured in screen heights. */
const HOLD = 0.85
const travel = (i: number) => {
  const [a, b] = [WAYPOINTS[i - 1].at, WAYPOINTS[i].at]
  return Math.max(0.3, Math.hypot(a[0] - b[0], a[2] - b[2]) * 0.075)
}

interface Key { scroll: number; index: number }
const keys: Key[] = []
const stops = new Map<SectionId, { scroll: number; index: number }>()
let cursor = 0
WAYPOINTS.forEach((w, i) => {
  if (i) cursor += travel(i)
  keys.push({ scroll: cursor, index: i })
  if (w.stop) {
    const last = i === WAYPOINTS.length - 1
    stops.set(w.stop, { scroll: cursor + (i && !last ? HOLD / 2 : 0), index: i })
    if (!last) cursor += i ? HOLD : HOLD / 2
    keys.push({ scroll: cursor, index: i })
  }
})

export const TOUR_LENGTH = cursor
export const SECTIONS = [...stops.keys()]
export const scrollOf = (id: SectionId) => stops.get(id)!.scroll
export const waypointOf = (id: SectionId) => WAYPOINTS[stops.get(id)!.index]

/** Position along the waypoints (fractional index) for a scroll distance. */
export function indexAt(scroll: number): number {
  const s = Math.min(Math.max(scroll, 0), TOUR_LENGTH)
  let k = 1
  while (k < keys.length - 1 && keys[k].scroll < s) k++
  const [a, b] = [keys[k - 1], keys[k]]
  const t = b.scroll === a.scroll ? 1 : (s - a.scroll) / (b.scroll - a.scroll)
  return a.index + (b.index - a.index) * t
}

/** The section the visitor is in, or approaching once past the halfway point. */
export function sectionAt(scroll: number): SectionId {
  let best = SECTIONS[0]
  for (const id of SECTIONS) if (Math.abs(scrollOf(id) - scroll) < Math.abs(scrollOf(best) - scroll)) best = id
  return best
}
