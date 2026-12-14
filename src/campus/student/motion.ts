import * as THREE from 'three'
import { ANKLE, FOREARM, HIP, SEATED_HIP, SHIN, THIGH, UPPER_ARM, type Body } from './body'
import { reach } from './limb'

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

export type Gesture = 'idle' | 'wave' | 'open' | 'present' | 'beckon' | 'heart' | 'desk'
type Pose = [shoulderX: number, shoulderZ: number, elbowX: number, elbowZ: number, wristY: number]

/** Arm angles for each gesture, for an arm on the +x side; the other arm mirrors z. */
const GESTURES: Record<Gesture, (t: number) => [Pose, Pose]> = {
  idle: () => [[0.04, 0.12, -0.3, 0, 0], [0.04, 0.12, -0.3, 0, 0]],
  wave: (t) => [[-0.45, 2.1, -0.5, 0.5 + Math.sin(t * 7.5) * 0.36, 1.5], [0.04, 0.12, -0.3, 0, 0]],
  open: (t) => [[-0.5, 0.5, -1 + Math.sin(t * 2.1) * 0.08, 0.4, 1.1], [-0.5, 0.5, -1 - Math.sin(t * 2.1) * 0.08, 0.4, 1.1]],
  present: (t) => [[-0.8, 0.85, -0.5 + Math.sin(t * 1.7) * 0.07, 0.25, 1.1], [0.02, 0.14, -0.4, 0, 0]],
  beckon: (t) => [[-0.95, 0.3, -1.25 + Math.sin(t * 5.5) * 0.36, 0.1, 1.2], [0.04, 0.12, -0.3, 0, 0]],
  heart: () => [[-0.55, -0.12, -1.75, -0.75, 0.4], [0.04, 0.12, -0.3, 0, 0]],
  desk: () => [[-0.72, 0.1, -0.72, -0.25, 0.3], [-0.72, 0.1, -0.72, -0.25, 0.3]],
}
const LAP: Pose = [-0.3, 0.1, -1.02, -0.18, 0.2]

interface Foot { x: number; z: number; yaw: number; t: number; seconds: number; from: [number, number, number]; to: [number, number, number] }

const p = new THREE.Vector3()
const hip = new THREE.Vector3()
const ankle = new THREE.Vector3()
const pole = new THREE.Vector3()
const q1 = new THREE.Quaternion()
const q2 = new THREE.Quaternion()
const q3 = new THREE.Quaternion()
const e = new THREE.Euler()

/**
 * Moves the student's body. The caller sets position, heading, how far it is
 * seated and what it looks at; feet, knees, hips and arms follow from those.
 */
export class Motion {
  x = 0
  z = 0
  heading = 0
  /** 0 standing, 1 seated. */
  sit = 0
  gesture: Gesture = 'idle'
  /** Where to look, in world space. */
  gaze: THREE.Vector3 | null = null
  /** What both hands hold, in world space, and how firmly (0 to 1). */
  hold = { x: 0, y: 0, z: 0, yaw: 0, width: 0.17, weight: 0 }
  mouth = 0
  happy = false
  still = false
  private feet: [Foot, Foot]
  private vx = 0
  private vz = 0
  private last = { x: 0, z: 0 }
  private lean = 0
  private hipY = HIP
  private look = { yaw: 0, pitch: 0, twist: 0 }
  private arms = [0, 1].map(() => [0.04, 0.12, -0.3, 0, 0] as Pose)

  constructor(readonly body: Body) {
    const foot = (): Foot => ({ x: 0, z: 0, yaw: 0, t: -1, seconds: 0.4, from: [0, 0, 0], to: [0, 0, 0] })
    this.feet = [foot(), foot()]
  }

  /** Puts the body somewhere at once; only used while nobody can see it. */
  place(x: number, z: number, heading: number) {
    Object.assign(this, { x, z, heading, vx: 0, vz: 0 })
    this.last = { x, z }
    this.feet.forEach((f, i) => {
      const [hx, hz] = this.home(i)
      Object.assign(f, { x: hx, z: hz, yaw: heading, t: -1 })
    })
  }

  /** Where a foot belongs under the body. */
  private home(i: number): [number, number] {
    const side = i ? -1 : 1
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)]
    const out = side * lerp(0.088, 0.115, this.sit)
    const ahead = this.sit * 0.37
    return [this.x + c * out + s * ahead, this.z - s * out + c * ahead]
  }

  private step(dt: number) {
    const k = 1 - Math.exp(-dt * 10)
    this.vx += ((this.x - this.last.x) / dt - this.vx) * k
    this.vz += ((this.z - this.last.z) / dt - this.vz) * k
    this.last = { x: this.x, z: this.z }
    const speed = Math.hypot(this.vx, this.vz)
    const seconds = clamp(0.5 - speed * 0.1, 0.3, 0.46)
    const limit = 0.035 + speed * 0.2
    const ahead = seconds + 0.21 // the body keeps moving during the step and for half of the stance
    const off = this.feet.map((f, i) => {
      const [hx, hz] = this.home(i)
      return Math.hypot(f.x - hx, f.z - hz) + Math.abs(turnTo(f.yaw, this.heading)) * 0.16
    })
    const swinging = this.feet.some((f) => f.t >= 0)
    const sitting = this.sit > 0.02 && this.sit < 0.98 // feet stay planted while sitting down
    if (!swinging && !sitting) {
      const i = off[0] >= off[1] ? 0 : 1
      if (off[i] > limit) {
        const f = this.feet[i]
        Object.assign(f, { t: 0, seconds, from: [f.x, f.z, f.yaw] })
      }
    }
    this.feet.forEach((f, i) => {
      if (f.t < 0) return
      f.t += dt / f.seconds
      const [hx, hz] = this.home(i)
      const left = Math.max(0, 1 - f.t)
      const reachAhead = speed > 0.12 ? left * f.seconds + (ahead - seconds) : 0
      f.to = [hx + this.vx * reachAhead, hz + this.vz * reachAhead, this.heading]
      const u = smoothstep(f.t, 0, 1)
      f.x = lerp(f.from[0], f.to[0], u)
      f.z = lerp(f.from[1], f.to[1], u)
      f.yaw = f.from[2] + turnTo(f.from[2], f.to[2]) * u
      if (f.t >= 1) f.t = -1
    })
    return speed
  }

  update(time: number, dt: number) {
    const { body, sit, heading } = this
    if (dt <= 0) return
    const speed = this.still ? (this.place(this.x, this.z, heading), 0) : this.step(dt)
    const t = this.still ? 0.4 : time
    const [s, c] = [Math.sin(heading), Math.cos(heading)]
    const breath = this.still ? 0 : Math.sin(t * 1.5)
    body.root.position.set(this.x, 0, this.z)
    body.root.rotation.y = heading

    // Ankles, in the root's space
    const ankles = this.feet.map((f, i) => {
      const [dx, dz] = [f.x - this.x, f.z - this.z]
      const local = { x: dx * c - dz * s, z: dx * s + dz * c }
      const [hx, hz] = this.home(i)
      const behind = (hx - f.x) * s + (hz - f.z) * c
      // The heel comes off the ground behind the body; the toes lift before landing
      let pitch = sit > 0.5 ? 0 : clamp((behind - 0.1) * 2.6, 0, 0.75)
      let lift = 0
      if (f.t >= 0) {
        lift = Math.sin(Math.PI * f.t) * (0.035 + speed * 0.045)
        pitch = lerp(pitch * (1 - f.t), -0.26 * Math.min(1, speed), smoothstep(f.t, 0.35, 0.9))
      }
      const yaw = turnTo(heading, f.yaw)
      const ball = 0.1
      const forward = ball - ball * Math.cos(pitch) + ANKLE * Math.sin(Math.max(0, pitch))
      return { x: local.x + Math.sin(yaw) * forward, y: ANKLE * Math.cos(pitch) + ball * Math.sin(Math.max(0, pitch)) + lift, z: local.z + Math.cos(yaw) * forward, yaw, pitch }
    })

    // Hips drop as far as the legs need, which gives the walk its natural rise and fall
    const longest = THIGH + SHIN - 0.004
    let top = HIP - 0.008 - speed * 0.012
    if (sit < 0.5) for (const a of ankles) top = Math.min(top, a.y + Math.sqrt(Math.max(0.05, longest ** 2 - a.z ** 2 - (Math.abs(a.x) - 0.088) ** 2)))
    this.hipY = this.still ? top : damp(this.hipY, top, 22, dt)
    const hipY = lerp(this.hipY, SEATED_HIP, sit)
    const sway = clamp((ankles[0].z - ankles[1].z) * 0.5, -0.3, 0.3)
    body.hips.position.set(0, hipY + breath * 0.002, 0)
    body.hips.rotation.set(0, -sway * 0.45, 0)

    // Gaze: hips and shoulders share large turns with the head
    let yaw = this.still ? 0 : Math.sin(t * 0.33) * 0.14
    let pitch = 0
    if (this.gaze) {
      const [dx, dz] = [this.gaze.x - this.x, this.gaze.z - this.z]
      yaw = clamp(turnTo(heading, Math.atan2(dx, dz)), -1.75, 1.75)
      pitch = clamp(-Math.atan2(this.gaze.y - (hipY + 0.74), Math.hypot(dx, dz)), -0.42, 0.34)
    }
    const ease = this.still ? 1e3 : 4.5
    this.look.yaw = damp(this.look.yaw, yaw, ease, dt)
    this.look.pitch = damp(this.look.pitch, pitch, ease, dt)
    this.look.twist = damp(this.look.twist, clamp(yaw * 0.34, -0.5, 0.5), ease, dt)
    const leaning = Math.sin(Math.PI * clamp(sit, 0, 1)) * 0.62 + speed * 0.045 + this.hold.weight * 0.1
    this.lean = damp(this.lean, leaning, this.still ? 1e3 : 12, dt)
    body.torso.rotation.set(this.lean + breath * 0.006, this.look.twist + sway * 0.7, 0)
    body.head.rotation.set(this.look.pitch - this.lean * 0.7, clamp(this.look.yaw - this.look.twist, -1.25, 1.25), this.still ? 0 : Math.sin(t * 0.9) * 0.022 + (this.mouth > 0.1 ? Math.sin(t * 3.1) * 0.025 : 0), 'YXZ')

    // Legs
    pole.set(0, 0, 1)
    body.legs.forEach((leg, i) => {
      const a = ankles[i]
      hip.set((i ? -1 : 1) * 0.088, body.hips.position.y, 0)
      leg.upper.position.copy(hip)
      pole.set(Math.sin(a.yaw) * 0.6, 0.001, 1).normalize()
      reach(hip, ankle.set(a.x, a.y, a.z), pole, THIGH, SHIN, 1, q1, q2)
      leg.upper.quaternion.copy(q1)
      leg.lower.quaternion.copy(q2)
      q3.copy(q1).multiply(q2).invert()
      leg.end.quaternion.setFromEuler(e.set(a.pitch, a.yaw, 0, 'YXZ')).premultiply(q3)
    })

    // Arms: gesture angles, a swing while walking, and hands that can take hold of something
    const poses = GESTURES[this.gesture](t)
    const rate = this.still ? 1e3 : this.gesture === 'wave' || this.gesture === 'beckon' ? 9 : 6
    body.root.updateMatrixWorld(true)
    body.arms.forEach((arm, i) => {
      const side = i ? -1 : 1
      const free = this.gesture === 'idle' || (i === 1 && !['open', 'desk'].includes(this.gesture))
      const goal = [...(free && sit > 0.5 ? LAP : poses[i])] as Pose
      if (free && speed > 0.05) {
        const swing = clamp((i ? ankles[0].z - ankles[1].z : ankles[1].z - ankles[0].z) * 1.15, -0.55, 0.55)
        goal[0] -= swing
        goal[2] -= 0.12 + Math.max(0, swing) * 0.5
      }
      const now = this.arms[i]
      goal.forEach((v, k) => (now[k] = damp(now[k], v, rate, dt)))
      arm.upper.quaternion.setFromEuler(e.set(now[0] + breath * 0.01, 0, side * now[1], 'XYZ'))
      arm.lower.quaternion.setFromEuler(e.set(now[2], 0, side * now[3], 'XYZ'))
      arm.end.quaternion.setFromEuler(e.set(0, side * now[4], 0, 'XYZ'))
      const w = this.hold.weight
      if (w > 0.001) {
        const h = this.hold
        p.set(h.x + Math.cos(h.yaw) * side * h.width, h.y, h.z - Math.sin(h.yaw) * side * h.width)
        body.torso.worldToLocal(p)
        p.sub(arm.upper.position).setLength(Math.max(0.1, p.length() - 0.085)) // the palm reaches past the wrist
        reach(hip.set(0, 0, 0), p, pole.set(side * 0.5, -1, -0.6).normalize(), UPPER_ARM, FOREARM, -1, q1, q2)
        arm.upper.quaternion.slerp(q1, w)
        arm.lower.quaternion.slerp(q2, w)
      }
    })
    body.face(t, this.mouth, this.happy)
  }
}
