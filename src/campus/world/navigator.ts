import Lenis from 'lenis'
import * as THREE from 'three'
import { live, useCampus, type Mode } from '../store'
import { route, walk, wallAlong, zoneAt, type Vec3, type ZoneId } from './layout'
import { indexAt, SEAT_EYE, SEAT_LOOK, SECTIONS, scrollOf, sectionAt, TOUR_LENGTH, WAYPOINTS, waypointOf, type SectionId } from './tour'

/**
 * Owns the visitor's position. In the guided tour the page scroll decides it, in
 * free exploration the visitor's input does, and during a trip a path between
 * rooms takes over briefly.
 */
interface Pose { x: number; y: number; z: number; yaw: number; pitch: number }

interface Trip { curve: THREE.CatmullRomCurve3 | null; from: Pose; to: Pose; seconds: number; elapsed: number; done: () => void }

const EYE = 1.68
const state = () => useCampus.getState()
const { clamp, lerp, damp, smootherstep } = THREE.MathUtils

const facing = (at: Vec3, look: Vec3): Pose => {
  const [dx, dy, dz] = [look[0] - at[0], look[1] - at[1], look[2] - at[2]]
  return { x: at[0], y: at[1], z: at[2], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }
}
/** Shortest signed turn from a to b. */
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

const seatPose = facing(SEAT_EYE, SEAT_LOOK)
const path = (key: 'at' | 'look') => new THREE.CatmullRomCurve3(WAYPOINTS.map((w) => new THREE.Vector3(...w[key])), false, 'catmullrom', 0.32)
const eyePath = path('at')
const lookPath = path('look')
const v = new THREE.Vector3()

function guidedPose(index: number): Pose {
  const u = index / (WAYPOINTS.length - 1)
  const at = eyePath.getPoint(u).toArray()
  return facing(at, lookPath.getPoint(u).toArray())
}

const SECTION_OF: Record<ZoneId, SectionId> = {
  exterior: 'exterior', lobby: 'reception', robotics: 'robotics', ai: 'ai', pathways: 'pathways', classroom: 'classroom', admissions: 'admissions',
}

let lenis: Lenis | null = null
let track: HTMLElement | null = null
let trip: Trip | null = null
let pose: Pose = guidedPose(0)
let still: SectionId = 'exterior'
let walkTo: [number, number] | null = null

/** Gives the camera's next aim while someone leads the visitor, or null when they have arrived. */
export type Guide = (dt: number) => { x: number; y: number; z: number; look: readonly [number, number, number]; rate: number } | null
let guide: Guide | null = null

/** A flight above the campus: rise from the entrance court, circle, and come back down. */
const AERIAL: { at: Vec3; look: Vec3 }[] = [
  { at: [15, 2.6, 41], look: [-3, 6.2, 0] },
  { at: [34, 9, 50], look: [0, 4, -4] },
  { at: [58, 26, 48], look: [0, 1, -14] },
  { at: [52, 34, 72], look: [0, 0, -16] },
  { at: [6, 30, 84], look: [0, 1, -12] },
  { at: [-34, 18, 66], look: [0, 3, -6] },
  { at: [-12, 7, 52], look: [-1, 5, -2] },
  { at: [15, 2.6, 41], look: [-3, 6.2, 0] },
]
const spline = (key: 'at' | 'look') => new THREE.CatmullRomCurve3(AERIAL.map((w) => new THREE.Vector3(...w[key])))
const flightAt = spline('at')
const flightLook = spline('look')
let flight: { from: number; seconds: number; elapsed: number; done: () => void } | null = null

function fly(from: number, seconds: number) {
  return new Promise<void>((resolve) => {
    flight = { from, seconds, elapsed: 0, done: resolve }
    state().set({ travelling: true, aloft: true })
  })
}

function followFlight(f: NonNullable<typeof flight>, dt: number) {
  f.elapsed += dt
  const k = Math.min(f.elapsed / f.seconds, 1)
  // Already moving when it starts part-way, always gentle at the end
  const e = f.from ? 1 - (1 - k) ** 2 * (1 + 0.6 * k) : smootherstep(k, 0, 1)
  const u = lerp(f.from, 1, Math.min(e, 1))
  pose = facing(flightAt.getPoint(u).toArray(), flightLook.getPoint(u).toArray())
  if (k < 1) return
  flight = null
  live.scroll = 0
  state().set({ travelling: false, aloft: false })
  f.done()
}
/** Look-around offset added to the pose by dragging or the arrow keys. */
const offset = { yaw: 0, pitch: 0, goalYaw: 0, goalPitch: 0 }
const held = { forward: 0, strafe: 0, turn: 0 }
let pace = { forward: 0, strafe: 0, turn: 0 }

const scrollRange = () => (track ? track.offsetHeight - innerHeight : 1)
const scrollNow = () => (scrollY / scrollRange()) * TOUR_LENGTH

function setScroll(value: number, smooth = false) {
  const top = (value / TOUR_LENGTH) * scrollRange()
  if (lenis && smooth) {
    const far = Math.abs(value - scrollNow())
    lenis.scrollTo(top, { duration: clamp(far * 1.5, 1.4, 5), easing: (t) => smootherstep(t, 0, 1), lock: true, force: true })
  } else {
    lenis ? lenis.scrollTo(top, { immediate: true, force: true }) : scrollTo({ top, behavior: 'instant' })
    live.scroll = value
  }
}

/** With reduced motion the camera never glides; it changes place behind a short fade. */
function cut(change: () => void) {
  if (state().cutting) return
  state().set({ cutting: true })
  setTimeout(() => {
    change()
    state().set({ cutting: false })
  }, 220)
}

function resetLook(instant = false) {
  offset.goalYaw = offset.goalPitch = 0
  if (instant) offset.yaw = offset.pitch = 0
}

function travel(to: Pose, done: () => void) {
  walkTo = null
  const finish = () => {
    pose = { ...to }
    resetLook(true)
    trip = null
    state().set({ travelling: false })
    done()
  }
  if (state().reducedMotion) return cut(finish)
  // Fold the current look-around into the starting pose so nothing jumps
  const from = { ...pose, yaw: pose.yaw + offset.yaw, pitch: pose.pitch + offset.pitch }
  resetLook(true)
  const points = route([from.x, from.z], [to.x, to.z]).filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.4)
  const curve = points.length > 1 ? new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.3) : null
  const seconds = curve ? clamp(1 + curve.getLength() / 8.5, 1.6, 9) : 0.8
  trip = { curve, from, to, seconds, elapsed: 0, done: finish }
  state().set({ travelling: true })
}

function followTrip(t: Trip, dt: number) {
  t.elapsed += dt
  const k = Math.min(t.elapsed / t.seconds, 1)
  const e = smootherstep(k, 0, 1)
  const { from, to } = t
  let heading = to.yaw
  if (t.curve) {
    t.curve.getPointAt(e, v)
    pose.x = v.x
    pose.z = v.z
    t.curve.getPointAt(Math.min(e + 0.06, 1), v)
    if (Math.hypot(v.x - pose.x, v.z - pose.z) > 0.05) heading = Math.atan2(pose.x - v.x, pose.z - v.z)
  } else {
    pose.x = lerp(from.x, to.x, e)
    pose.z = lerp(from.z, to.z, e)
  }
  pose.y = lerp(from.y, to.y, e)
  // Look along the path in the middle, and settle on the destination at the end
  const arrive = smootherstep(k, 0.6, 1)
  const wanted = heading + turn(heading, to.yaw) * arrive
  pose.yaw += turn(pose.yaw, wanted) * (1 - Math.exp(-dt * lerp(3.2, 14, arrive)))
  pose.pitch = lerp(from.pitch, to.pitch, e)
  if (k === 1) {
    const remaining = turn(pose.yaw, to.yaw)
    t.done()
    offset.yaw = -remaining // any last fraction of a turn eases out
  }
}

function followGuide(lead: Guide, dt: number) {
  const aim = lead(dt)
  if (!aim) return nav.leaveGuide()
  const k = 1 - Math.exp(-dt * aim.rate)
  pose.x += (aim.x - pose.x) * k
  pose.y += (aim.y - pose.y) * k
  pose.z += (aim.z - pose.z) * k
  const [dx, dy, dz] = [aim.look[0] - pose.x, aim.look[1] - pose.y, aim.look[2] - pose.z]
  const e = 1 - Math.exp(-dt * 4)
  pose.yaw += turn(pose.yaw, Math.atan2(-dx, -dz)) * e
  pose.pitch += (Math.atan2(dy, Math.hypot(dx, dz)) - pose.pitch) * e
}

function explore(dt: number) {
  const ease = 1 - Math.exp(-dt * 9)
  for (const key of ['forward', 'strafe', 'turn'] as const) pace[key] += (held[key] - pace[key]) * ease
  pose.yaw -= pace.turn * dt * 1.7
  let dx = 0
  let dz = 0
  if (held.forward || held.strafe) walkTo = null
  if (Math.abs(pace.forward) + Math.abs(pace.strafe) > 0.01) {
    const [s, c] = [Math.sin(pose.yaw), Math.cos(pose.yaw)]
    dx = (-s * pace.forward + c * pace.strafe) * 3.6 * dt
    dz = (-c * pace.forward - s * pace.strafe) * 3.6 * dt
  } else if (walkTo) {
    const [tx, tz] = [walkTo[0] - pose.x, walkTo[1] - pose.z]
    const far = Math.hypot(tx, tz)
    const step = Math.min(far, Math.min(3.4, 0.7 + far * 1.8) * dt)
    if (far < 0.12) walkTo = null
    else [dx, dz] = [(tx / far) * step, (tz / far) * step]
  }
  if (dx || dz) {
    const [x, z] = walk(pose.x, pose.z, dx, dz)
    if (walkTo && Math.hypot(x - pose.x, z - pose.z) < Math.hypot(dx, dz) * 0.2) walkTo = null // blocked
    pose.x = x
    pose.z = z
  }
  pose.y = damp(pose.y, EYE, 6, dt)
}

function takeBack(e: Event) {
  if (e instanceof KeyboardEvent && e.key !== 'Escape') return
  nav.leaveGuide()
}

export const nav = {
  start(element: HTMLElement) {
    track = element
    if (!state().reducedMotion) lenis = new Lenis({ autoRaf: false, lerp: 0.085, wheelMultiplier: 0.9 })
    scrollTo({ top: 0, behavior: 'instant' })
    return () => {
      lenis?.destroy()
      lenis = null
    }
  },

  /** Moves everything on by one frame and returns the camera pose. */
  update(time: number, dt: number): Pose {
    lenis?.raf(time * 1000)
    const s = state()
    if (flight) followFlight(flight, dt)
    else if (trip) followTrip(trip, dt)
    else if (guide) followGuide(guide, dt)
    else if (s.mode === 'guided') {
      const goal = scrollNow()
      if (s.reducedMotion) {
        const section = sectionAt(goal)
        if (section !== still && !s.cutting) cut(() => { still = section; pose = guidedPose(indexAt(scrollOf(section))) })
        live.scroll = goal
      } else {
        const before = live.scroll
        live.scroll = damp(live.scroll, goal, 9, dt)
        if (!s.seated && Math.abs(live.scroll - before) > 0.002) resetLook() // moving on looks ahead again
        pose = guidedPose(indexAt(live.scroll))
      }
      const section = s.reducedMotion ? still : sectionAt(live.scroll)
      const seated = section === 'seat' && Math.abs(goal - scrollOf('seat')) < 0.45
      if (section !== s.section || seated !== s.seated) s.set({ section, seated })
    } else if (!s.seated) explore(dt)

    offset.yaw = damp(offset.yaw, offset.goalYaw, 8, dt)
    offset.pitch = damp(offset.pitch, offset.goalPitch, 8, dt)
    if (s.seated && held.turn) nav.look(-held.turn * dt * 0.9, 0)
    if (s.seated && held.forward) nav.look(0, held.forward * dt * 0.6)

    live.x = pose.x
    live.z = pose.z
    live.yaw = pose.yaw + offset.yaw
    live.pitch = pose.pitch + offset.pitch
    const zone = pose.y > 5 ? 'exterior' : zoneAt(live.x, live.z)
    if (zone !== s.zone) s.set({ zone })
    if ((s.mode === 'free' || guide) && !trip && !flight) {
      const section = s.seated ? 'seat' : SECTION_OF[zone]
      if (section !== s.section) s.set({ section })
    }
    return { ...pose, yaw: live.yaw, pitch: live.pitch }
  },

  /** Turns the view by an amount in radians, within natural limits. */
  look(yaw: number, pitch: number) {
    const s = state()
    if (trip || flight || guide) return
    if (s.mode === 'free' && !s.seated) {
      pose.yaw += yaw
      pose.pitch = clamp(pose.pitch + pitch, -0.95, 0.95)
      return
    }
    const [maxYaw, down, up] = s.seated ? [1.6, -0.5, 0.45] : [0.75, -0.35, 0.35]
    offset.goalYaw = clamp(offset.goalYaw + yaw, -maxYaw, maxYaw)
    offset.goalPitch = clamp(offset.goalPitch + pitch, down, up)
  },
  resetLook,

  hold(key: keyof typeof held, value: number) {
    held[key] = value
  },
  release() {
    held.forward = held.strafe = held.turn = 0
  },

  /** Walks in a straight line to a point on the floor, stopping at walls. */
  walkTo(x: number, z: number) {
    const s = state()
    if (s.mode !== 'free' || s.seated || trip || flight || guide) return
    const reach = wallAlong(pose.x, pose.z, x, z)
    const back = reach < 1 ? 0.6 / Math.max(0.6, Math.hypot(x - pose.x, z - pose.z)) : 0
    const k = Math.max(0, reach - back)
    const goal: [number, number] = [pose.x + (x - pose.x) * k, pose.z + (z - pose.z) * k]
    if (s.reducedMotion) cut(() => { [pose.x, pose.z] = walk(pose.x, pose.z, goal[0] - pose.x, goal[1] - pose.z) })
    else walkTo = goal
  },

  /** Lets someone lead the visitor. Scrolling, dragging the page or Escape takes control back. */
  escort(lead: Guide) {
    if (trip || flight || guide || state().cutting) return
    pose = { ...pose, yaw: pose.yaw + offset.yaw, pitch: pose.pitch + offset.pitch }
    resetLook(true)
    walkTo = null
    guide = lead
    lenis?.stop()
    state().set({ escorted: true, seated: false })
    addEventListener('wheel', takeBack, { passive: true })
    addEventListener('touchmove', takeBack, { passive: true })
    addEventListener('keydown', takeBack)
  },
  /** Ends the walk: the visitor stays in the room they have reached. */
  leaveGuide(then?: SectionId) {
    if (!guide) return
    guide = null
    for (const type of ['wheel', 'touchmove', 'keydown']) removeEventListener(type, takeBack)
    const zone = zoneAt(pose.x, pose.z)
    state().set({ escorted: false, section: SECTION_OF[zone] })
    if (state().mode === 'free') return
    lenis?.start()
    if (!then) nav.goTo(SECTION_OF[zone], true)
  },

  goTo(id: SectionId, direct = false): void {
    if (guide) nav.leaveGuide(id)
    const s = state()
    if (trip || flight || s.cutting) return
    if (s.mode === 'guided') {
      const near = !direct && Math.abs(SECTIONS.indexOf(id) - SECTIONS.indexOf(s.section)) === 1 && Math.abs(live.scroll - scrollOf(s.section)) < 1.5
      if (near && !s.reducedMotion) return setScroll(scrollOf(id), true)
      if (s.reducedMotion) return setScroll(scrollOf(id))
      s.set({ seated: false })
      return travel(guidedPose(indexAt(scrollOf(id))), () => {
        setScroll(scrollOf(id))
        state().set({ section: id })
      })
    }
    if (id === 'seat') return nav.sit()
    s.set({ seated: false })
    const { at, look } = waypointOf(id)
    travel(facing(at, look), () => {})
  },

  /** Opening descent from the air to the entrance court. Scrolling or pressing a key skips it. */
  arrive() {
    if (state().reducedMotion || state().mode !== 'guided') return
    void fly(4 / 7, 9)
    const skip = () => {
      if (flight) flight.elapsed = Math.max(flight.elapsed, flight.seconds - 0.9)
      for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) removeEventListener(type, skip)
    }
    for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(type, skip, { passive: true })
  },
  /** Circles the campus from above, starting and ending at the entrance court. */
  flyover() {
    const s = state()
    if (trip || flight || s.cutting) return
    if (s.mode === 'free') return nav.setMode('guided')
    if (s.reducedMotion || s.section === 'exterior') return s.reducedMotion ? nav.goTo('exterior') : void fly(0, 26)
    s.set({ seated: false })
    travel(guidedPose(0), () => {
      setScroll(0)
      state().set({ section: 'exterior' })
      void fly(0, 26)
    })
  },

  sit(): void {
    if (state().mode === 'guided') return nav.goTo('seat')
    if (!trip && !flight && !state().seated) travel(seatPose, () => state().set({ seated: true }))
  },
  stand(): void {
    if (trip) return
    if (state().mode === 'guided') return nav.goTo('admissions')
    state().set({ seated: false })
    travel({ ...seatPose, y: EYE, z: -25 }, () => {})
  },

  setMode(mode: Mode) {
    const s = state()
    if (guide) nav.leaveGuide(mode === s.mode ? undefined : s.section)
    if (mode === s.mode || trip || flight || s.cutting) return
    if (mode === 'free') {
      lenis?.stop()
      document.documentElement.classList.add('campus-free')
      pose.yaw += offset.yaw
      pose.pitch += offset.pitch
      resetLook(true)
      s.set({ mode, seated: false })
      if (s.section === 'seat') travel({ ...seatPose, y: EYE, z: -25 }, () => {})
      return
    }
    const id = s.section
    s.set({ seated: false, travelling: true })
    travel(guidedPose(indexAt(scrollOf(id))), () => {
      state().set({ mode, section: id })
      still = id
      document.documentElement.classList.remove('campus-free') // the page can scroll again
      lenis?.resize()
      lenis?.start()
      setScroll(scrollOf(id))
    })
  },

  /** Stops page scrolling while a panel is open. */
  pause(paused: boolean) {
    nav.release()
    if (state().mode === 'guided') paused ? lenis?.stop() : lenis?.start()
  },
}
