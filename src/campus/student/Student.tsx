import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Clickable } from '../robots/Robots'
import { studentChair } from '../scene/Classroom'
import { live, useCampus } from '../store'
import { isBlocked, VISIBLE_FROM, wallAlong, zoneAt } from '../world/layout'
import { nav } from '../world/navigator'
import { createStudent } from './body'
import { Motion } from './motion'
import { CHAIR, POST_AT, POSTS, walkway, type Post } from './route'
import { ACTING, LINE_AT, talk, useTalk } from './talk'

const { clamp, damp, lerp, smootherstep, smoothstep } = THREE.MathUtils
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const AWAY = -Math.PI // facing the classroom screen

/** Where the student is, for the escorting camera, the map and tests. */
export const student = { x: 0, z: 0, post: 'court' as Post | null, seated: false, settled: false }

const point = new THREE.Vector3()
const visitor = new THREE.Vector3()
const screen = new THREE.Vector3(23, 2.4, -39.6)

/**
 * The student's behaviour is written as a script: each `yield` waits for the
 * next frame, so walking, pulling out the chair and sitting down read in order.
 */
class Student {
  readonly motion: Motion
  readonly chair = studentChair()
  private dt = 0
  private time = 0
  private speed = 0
  private dwell = 0
  private chairZ = CHAIR.tucked
  private script: Generator<void>
  private section = useCampus.getState().section
  private escorted = false
  private trail: [number, number][] = []

  constructor(private camera: THREE.Camera) {
    this.motion = new Motion(createStudent())
    const [x, z] = POSTS.court
    this.motion.place(x, z, Math.atan2(15 - x, 41 - z))
    this.script = this.live()
  }

  /* ---- helpers ---- */

  private get goal(): Post {
    const s = useCampus.getState()
    return s.escorted ? 'class' : POST_AT[s.section]
  }

  /** Whether the visitor could see someone standing at a point. */
  private seen(x: number, z: number) {
    const zone = useCampus.getState().zone
    if (!VISIBLE_FROM[zone].includes(zoneAt(x, z))) return false
    const far = Math.hypot(x - live.x, z - live.z)
    if (far < 1.5) return true
    point.set(x, 1, z).project(this.camera)
    if (point.z > 1 || Math.abs(point.x) > 1.12) return false
    return wallAlong(live.x, live.z, x, z, true) > 0.98
  }

  private face(heading: number, rate = 5) {
    this.motion.heading += turnTo(this.motion.heading, heading) * (1 - Math.exp(-this.dt * rate))
  }
  private faceVisitor(rate = 3) {
    this.face(Math.atan2(live.x - this.motion.x, live.z - this.motion.z), rate)
  }

  private *wait(seconds: number, each?: (k: number) => void) {
    for (let t = 0; t < seconds; ) {
      t = Math.min(seconds, t + this.dt)
      each?.(t / seconds)
      yield
    }
  }

  /* ---- script ---- */

  private *live(): Generator<void> {
    for (;;) {
      const { goal, motion } = this
      if (goal !== student.post) {
        if (student.seated) yield* this.standUp()
        yield* this.travel(this.goal)
        continue
      }
      if (goal === 'class') {
        if (!student.seated) yield* this.sitDown()
        else this.turnOnChair()
      } else {
        student.settled = true
        motion.gaze = visitor
        const off = Math.abs(turnTo(motion.heading, Math.atan2(live.x - motion.x, live.z - motion.z)))
        if (off > 0.5 || useTalk.getState().speaking) this.faceVisitor()
      }
      yield
    }
  }

  private *travel(goal: Post): Generator<void> {
    const { motion } = this
    student.post = null
    student.settled = false
    const curve = walkway([motion.x, motion.z], POSTS[goal])
    const length = curve.getLength()
    curve.arcLengthDivisions = Math.ceil(length * 8)
    curve.updateArcLengths()
    let s = 0
    this.speed = 0
    const ahead = new THREE.Vector3()
    let aside = 0
    let side = 0
    while (s < length - 0.02) {
      if (this.goal !== goal) {
        this.speed = 0
        return
      }
      const still = useCampus.getState().reducedMotion
      const { escorted } = useCampus.getState()
      // Nobody is watching: continue from the last hidden point before the student comes into view
      const unseen = !escorted && !this.seen(motion.x, motion.z)
      if (still) s = length
      else if (unseen && length - s > 5) {
        let next = s
        for (let d = length - 2.5; d > s; d -= 0.5) {
          curve.getPointAt(d / length, point)
          const [x, z] = [point.x, point.z]
          if (!this.seen(x, z)) { next = d; break }
        }
        if (next > s + 1) {
          s = next
          curve.getPointAt(s / length, point)
          curve.getTangentAt(s / length, ahead)
          motion.place(point.x, point.z, Math.atan2(ahead.x, ahead.z))
        }
      }
      const left = length - s
      // Waits for a visitor who is being escorted, and hurries when it is far behind
      const behind = escorted ? Math.hypot(live.x - motion.x, live.z - motion.z) : 0
      const pace = escorted ? (behind > 5.5 ? 0.35 : zoneAt(motion.x, motion.z) === 'exterior' ? 1.7 : 1.45) : left > 9 ? 1.65 : 1.25
      this.speed = damp(this.speed, Math.min(pace, 0.25 + left * 1.4), 4, this.dt)
      s = Math.min(length, s + this.speed * this.dt)
      curve.getPointAt(s / length, point)
      curve.getTangentAt(s / length, ahead)
      // Steps aside for a visitor who stands on the way
      const [vx, vz] = [live.x - point.x, live.z - point.z]
      const close = escorted ? 0 : clamp(1.6 - Math.hypot(vx, vz) / 1.6, 0, 1) * clamp(left, 0, 1)
      if (!side && close) side = vx * ahead.z - vz * ahead.x > 0 ? -1 : 1
      if (!close && aside < 0.01) side = 0
      aside = damp(aside, close * 1.15, 5, this.dt)
      const [ax, az] = [point.x + ahead.z * side * aside, point.z - ahead.x * side * aside]
      const free = !isBlocked(ax, az)
      motion.x = free ? ax : point.x
      motion.z = free ? az : point.z
      curve.getPointAt(Math.min(1, (s + 0.45) / length), ahead)
      if (ahead.distanceToSquared(point) > 0.01) this.face(Math.atan2(ahead.x - point.x, ahead.z - point.z), 7)
      // Glances back while talking
      motion.gaze = useTalk.getState().speaking && s > 1 && Math.sin(this.time * 1.1) > 0.1 ? visitor : null
      yield
    }
    this.speed = 0
    student.post = goal
  }

  /** Moves in a straight line while facing one way. */
  private *shift(x: number, z: number, heading: number, speed = 0.75) {
    const { motion } = this
    const [x0, z0] = [motion.x, motion.z]
    const far = Math.hypot(x - x0, z - z0)
    yield* this.wait(far / speed, (k) => {
      const u = smoothstep(k, 0, 1) * 0.4 + k * 0.6
      motion.x = lerp(x0, x, u)
      motion.z = lerp(z0, z, u)
      this.face(heading, 6)
    })
  }

  private *sitDown() {
    const { motion } = this
    const { x } = CHAIR
    motion.gaze = null
    motion.gesture = 'idle'
    if (useCampus.getState().reducedMotion) {
      motion.place(x, CHAIR.seated, AWAY)
      this.chairZ = CHAIR.seated
      motion.sit = 1
      motion.place(x, CHAIR.seated, AWAY)
    } else {
      const look = point.set(x, 0.9, CHAIR.tucked).clone()
      motion.gaze = look
      if (this.chairZ === CHAIR.tucked) {
        // Take hold of the chair and pull it out
        yield* this.shift(x, CHAIR.tucked + 0.74, AWAY)
        yield* this.wait(0.45, () => this.face(AWAY, 8))
        const hold = motion.hold
        Object.assign(hold, { x, y: 0.9, z: this.chairZ + 0.27, yaw: AWAY, width: 0.15 })
        yield* this.wait(0.5, (k) => (hold.weight = smoothstep(k, 0, 1)))
        yield* this.wait(0.95, (k) => {
          this.chairZ = lerp(CHAIR.tucked, CHAIR.out, smootherstep(k, 0, 1))
          hold.z = this.chairZ + 0.27
          motion.z = this.chairZ + 0.74
        })
        yield* this.wait(0.35, (k) => (hold.weight = 1 - smoothstep(k, 0, 1)))
      }
      // Step around it
      yield* this.shift(x - 0.62, -25.45, AWAY)
      yield* this.shift(x - 0.6, -26.36, AWAY)
      yield* this.shift(x, -26.43, AWAY, 0.6)
      yield* this.wait(0.35, () => this.face(AWAY, 10))
      motion.gaze = null
      const z = motion.z
      yield* this.wait(1.25, (k) => {
        motion.heading = AWAY
        const u = smootherstep(k, 0, 1)
        motion.sit = u
        motion.z = lerp(z, CHAIR.out, u)
      })
      motion.sit = 1
      // Draw the chair in and get comfortable
      yield* this.wait(0.2)
      yield* this.wait(0.6, (k) => (this.chairZ = motion.z = lerp(CHAIR.out, CHAIR.seated, smoothstep(k, 0, 1))))
      motion.gaze = screen
      motion.gesture = 'desk'
      yield* this.wait(1.7)
      motion.gesture = 'idle'
    }
    student.seated = true
    student.settled = true
  }

  /** Seated: watches the screen, and turns on the chair to talk to the visitor. */
  private turnOnChair() {
    const { motion } = this
    const { zone, section } = useCampus.getState()
    const talking = zone === 'classroom' && (useTalk.getState().speaking || this.dwell < 12 || section === 'seat')
    motion.gaze = talking ? visitor : screen
    const to = turnTo(AWAY, Math.atan2(live.x - motion.x, live.z - motion.z))
    this.face(AWAY + (talking ? clamp(to * 0.62, -1.3, 1.3) : 0), 3.2)
    // The hips stay over the seat while the knees swing round
    motion.x = CHAIR.x
    motion.z = CHAIR.seated
  }

  private *standUp() {
    const { motion } = this
    student.seated = student.settled = false
    motion.gaze = null
    if (!useCampus.getState().reducedMotion && this.seen(motion.x, motion.z)) {
      yield* this.wait(0.7, () => this.face(AWAY, 8))
      yield* this.wait(0.5, (k) => (this.chairZ = motion.z = lerp(CHAIR.seated, CHAIR.out, smoothstep(k, 0, 1))))
      yield* this.wait(1.1, (k) => {
        motion.sit = 1 - smootherstep(k, 0, 1)
        motion.z = lerp(CHAIR.out, -26.43, 1 - motion.sit)
      })
      motion.sit = 0
      yield* this.shift(CHAIR.x - 0.62, -26.36, AWAY, 0.7)
      yield* this.shift(CHAIR.x - 0.7, -25.4, AWAY, 0.9)
    } else {
      motion.sit = 0
      motion.place(CHAIR.x - 0.7, -25.4, 0)
    }
    student.post = null
  }

  /* ---- every frame ---- */

  update(time: number, delta: number) {
    const { motion } = this
    const s = useCampus.getState()
    const { away } = useTalk.getState()
    this.dt = Math.min(delta, 0.05)
    this.time = time
    if (s.section !== this.section) {
      this.section = s.section
      this.dwell = 0
      // The visitor has moved on, so the last message no longer fits
      const { line } = useTalk.getState()
      if (line && !s.escorted && line !== 'next' && line !== LINE_AT[s.section]) {
        talk.hush()
        useTalk.setState({ line: null })
      }
    }
    // Stopped on the way: the button to talk to the student offers the walk again
    if (this.escorted && !s.escorted && useTalk.getState().line !== 'next') {
      talk.hush()
      useTalk.setState({ line: null })
    }
    this.escorted = s.escorted
    this.dwell += this.dt
    visitor.set(live.x, 1.62, live.z)
    motion.still = s.reducedMotion
    this.script.next()
    student.x = motion.x
    student.z = motion.z

    const mouth = talk.tick(this.dt)
    motion.mouth = damp(motion.mouth, mouth, 24, this.dt)
    if (!away) this.speak()
    const { line, phrase, speaking } = useTalk.getState()
    if (student.seated || student.post || speaking) motion.gesture = speaking && line ? ACTING[line][phrase] ?? 'idle' : 'idle'
    motion.happy = speaking && (motion.gesture === 'wave' || motion.gesture === 'heart')

    const visible = !away && VISIBLE_FROM[s.zone].includes(zoneAt(motion.x, motion.z))
    motion.body.root.visible = visible
    motion.update(this.time, this.dt)

    // The chair is put back once nobody is looking
    if (!student.seated && student.post !== 'class' && !this.seen(CHAIR.x, CHAIR.out) && motion.sit === 0) this.chairZ = CHAIR.tucked
    this.chair.position.set(CHAIR.x, 0, this.chairZ)
  }

  /** Each line is spoken once, when the student and the visitor are both there. */
  private speak() {
    const s = useCampus.getState()
    const { speaking, line, small } = useTalk.getState()
    if (!s.ready || s.panel || s.aloft || s.cutting) return
    const far = Math.hypot(live.x - this.motion.x, live.z - this.motion.z)
    if (s.escorted) {
      if (student.seated && !speaking && !talk.heard('classroom')) talk.say('classroom')
      else if (student.seated && !speaking && line === 'classroom') talk.say('next')
      else if (!speaking && s.zone === 'lobby' && !talk.heard('entrance')) talk.say('entrance')
      else if (!speaking && zoneAt(this.motion.x, this.motion.z) === 'pathways' && !talk.heard('pathways')) talk.say('pathways')
      return
    }
    if (s.travelling || speaking || small) return
    const id = LINE_AT[s.section]
    const here = student.post === POST_AT[s.section] && student.settled
    if (!talk.heard(id) && here && far < 16 && this.dwell > 0.8) talk.say(id)
    else if (s.section === 'classroom' && line === 'classroom' && here) talk.say('next')
  }

  /* ---- walking to class together ---- */

  /** Camera pose that follows the student, then watches from beside the desk. */
  escort = (dt: number) => {
    const { motion, trail } = this
    const last = trail[trail.length - 1]
    if (!last || Math.hypot(last[0] - motion.x, last[1] - motion.z) > 0.12) trail.push([motion.x, motion.z])
    const s = useTalk.getState()
    if (student.seated && !s.speaking && talk.heard('next') && s.line === 'next') return null
    if (student.post === 'class') {
      const near = live.z > -25.6 && live.x < 17.6
      return { x: near ? 17.95 : 18.05, y: near ? 1.6 : 1.42, z: near ? -25.2 : -28.05, look: [motion.x, lerp(1.25, 0.98, motion.sit), motion.z] as const, rate: 1.9, dt }
    }
    const [x, z] = trail[Math.max(0, trail.length - 1 - 25)]
    const [fx, fz] = [motion.x - x, motion.z - z]
    const d = Math.hypot(fx, fz)
    if (d < 1.6) return { x: live.x, y: 1.62, z: live.z, look: [motion.x, 1.3, motion.z] as const, rate: 2.5, dt }
    return { x: x - (fz / d) * -0.5, y: 1.62, z: z + (fx / d) * 0.5, look: [motion.x, 1.22, motion.z] as const, rate: 2.6, dt }
  }
  startEscort() {
    this.trail = [[live.x, live.z]]
  }
}

let current: Student | null = null

/** Walks to class with the visitor. With reduced motion it goes straight there. */
export function walkToClass() {
  const s = useCampus.getState()
  if (s.reducedMotion || !current || useTalk.getState().away) return nav.goTo('classroom')
  if (s.escorted || s.travelling) return
  current.startEscort()
  if (student.seated) return nav.goTo('classroom')
  nav.escort(current.escort)
  useTalk.setState({ small: false })
  talk.say('walk')
}

export function StudentRobot() {
  const camera = useThree((s) => s.camera)
  const one = useMemo(() => new Student(camera), [camera])
  useEffect(() => {
    current = one
    return () => void (current = null)
  }, [one])
  useFrame(({ clock }, dt) => one.update(clock.elapsedTime, dt))
  return (
    <>
      <primitive object={one.chair} />
      <Clickable onSelect={() => { useTalk.setState({ small: false }); if (!useTalk.getState().speaking) talk.replay() }}>
        <primitive object={one.motion.body.root} />
      </Clickable>
    </>
  )
}
