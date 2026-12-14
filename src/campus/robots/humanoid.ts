import * as THREE from 'three'
import { Batch } from '../world/batch'
import { screenMaterial, plane } from '../world/screens'

export type Lathe = [radius: number, height: number][]
export const lathe = (profile: Lathe, segments = 40) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments)
export const capsule = (radius: number, length: number) => new THREE.CapsuleGeometry(radius, length, 8, 20)

interface Arm { shoulder: THREE.Group; elbow: THREE.Group; wrist: THREE.Group }
interface Leg { hip: THREE.Group; knee: THREE.Group }

export interface Humanoid {
  root: THREE.Group
  torso: THREE.Group
  head: THREE.Group
  eyes: THREE.Object3D
  arms: [Arm, Arm]
  legs: Leg[]
}

export const joint = (parent: THREE.Object3D, x: number, y: number, z: number, part?: Batch) => {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  if (part) g.add(part.build())
  parent.add(g)
  return g
}

/** An articulated service robot, about 1.68 m tall, on a wheeled base or on legs. */
export function createHumanoid(stance: 'base' | 'legs'): Humanoid {
  const root = new THREE.Group()
  const hipHeight = 0.86
  const legs: Leg[] = []

  if (stance === 'base') {
    root.add(new Batch()
      .ground(1.1, 1.1, [0, 0, 0])
      .add('ceramic', lathe([[0, 0.05], [0.27, 0.05], [0.3, 0.09], [0.29, 0.15], [0.2, 0.3], [0.135, 0.52], [0.115, 0.7], [0.12, 0.82], [0, 0.84]]), [0, 0, 0])
      .add('rubber', new THREE.CylinderGeometry(0.265, 0.265, 0.05, 40), [0, 0.03, 0])
      .add('glowTeal', new THREE.TorusGeometry(0.298, 0.005, 8, 64).rotateX(Math.PI / 2), [0, 0.115, 0], { shadow: false })
      .build())
  } else {
    root.add(new Batch().ground(1, 0.9, [0, 0, 0]).build())
    for (const side of [-1, 1]) {
      const hip = joint(root, side * 0.1, hipHeight, 0, new Batch()
        .add('graphite', new THREE.SphereGeometry(0.075, 24, 16), [0, 0, 0])
        .add('ceramic', capsule(0.068, 0.25), [0, -0.2, 0]))
      const knee = joint(hip, 0, -0.4, 0, new Batch()
        .add('graphite', new THREE.CylinderGeometry(0.056, 0.056, 0.13, 24).rotateZ(Math.PI / 2), [0, 0, 0])
        .add('ceramic', new THREE.CylinderGeometry(0.06, 0.043, 0.3, 24), [0, -0.19, 0.004])
        .add('graphite', new THREE.SphereGeometry(0.046, 20, 14), [0, -0.365, 0])
        .soft('graphite', [0.105, 0.06, 0.25], [0, -0.455, 0.045], 0.028)
        .soft('rubber', [0.11, 0.02, 0.255], [0, -0.462, 0.045], 0.008))
      legs.push({ hip, knee })
    }
  }

  const torso = joint(root, 0, hipHeight, 0, new Batch()
    .add('graphite', lathe([[0, -0.06], [0.12, -0.05], [0.135, 0], [0.11, 0.08], [0.1, 0.14], [0, 0.15]]), [0, 0, 0])
    .add('ceramic', lathe([[0, 0.1], [0.112, 0.11], [0.145, 0.2], [0.178, 0.33], [0.182, 0.42], [0.15, 0.5], [0.07, 0.545], [0, 0.55]]).scale(1, 1, 0.74), [0, 0, 0])
    .add('steel', new THREE.TorusGeometry(0.114, 0.006, 8, 48).rotateX(Math.PI / 2).scale(1, 1, 0.76), [0, 0.112, 0])
    .add('graphite', new THREE.CylinderGeometry(0.045, 0.056, 0.1, 24), [0, 0.575, 0])
    .add('glowGold', new THREE.TorusGeometry(0.026, 0.0035, 8, 32), [0, 0.36, 0.1365], { shadow: false, rotate: [-0.1, 0, 0] }))

  const head = joint(torso, 0, 0.61, 0, new Batch()
    .add('ceramic', new THREE.SphereGeometry(0.125, 40, 30).scale(0.88, 1.12, 1), [0, 0.12, 0])
    // Smooth glass face, slightly proud of the shell
    .add('darkGlass', new THREE.SphereGeometry(0.1285, 40, 30, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.26, Math.PI * 0.46).scale(0.88, 1.12, 1), [0, 0.12, 0])
    .add('steel', new THREE.CylinderGeometry(0.036, 0.036, 0.232, 24).rotateZ(Math.PI / 2), [0, 0.12, -0.005])
    .add('graphite', new THREE.CylinderGeometry(0.023, 0.023, 0.24, 24).rotateZ(Math.PI / 2), [0, 0.12, -0.005]))
  const eyes = joint(head, 0, 0.138, 0.126, new Batch()
    .add('glowTeal', new THREE.SphereGeometry(0.0125, 16, 12).scale(1, 1.25, 0.3), [-0.036, 0, -0.004], { shadow: false })
    .add('glowTeal', new THREE.SphereGeometry(0.0125, 16, 12).scale(1, 1.25, 0.3), [0.036, 0, -0.004], { shadow: false }))

  const arms = [-1, 1].map((side): Arm => {
    const shoulder = joint(torso, side * 0.212, 0.43, 0, new Batch()
      .add('graphite', new THREE.SphereGeometry(0.058, 24, 18), [0, 0, 0])
      .add('ceramic', new THREE.SphereGeometry(0.069, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateZ(-side * 0.5), [side * 0.004, 0.003, 0])
      .add('ceramic', capsule(0.045, 0.14), [0, -0.135, 0]))
    const elbow = joint(shoulder, 0, -0.27, 0, new Batch()
      .add('graphite', new THREE.CylinderGeometry(0.042, 0.042, 0.092, 24).rotateZ(Math.PI / 2), [0, 0, 0])
      .add('ceramic', new THREE.CylinderGeometry(0.045, 0.032, 0.185, 24), [0, -0.125, 0])
      .add('steel', new THREE.CylinderGeometry(0.029, 0.029, 0.03, 20), [0, -0.228, 0]))
    const hand = new Batch().soft('graphite', [0.034, 0.085, 0.074], [0, -0.095, 0], 0.014)
    for (let f = 0; f < 4; f++) {
      const z = -0.027 + f * 0.018
      const l = f === 0 || f === 3 ? 0.036 : 0.044
      hand.add('graphite', capsule(0.0072, l), [0, -0.12, z], { rotate: [0, 0, -side * 0.12] })
      hand.add('steel', capsule(0.0064, l * 0.7), [-side * 0.008, -0.165, z], { rotate: [0, 0, -side * 0.38] })
    }
    hand.add('graphite', capsule(0.0085, 0.038), [-side * 0.006, -0.07, 0.048], { rotate: [-0.7, 0, 0] })
    return { shoulder, elbow, wrist: joint(elbow, 0, -0.238, 0, hand) }
  }) as [Arm, Arm]

  return { root, torso, head, eyes, arms, legs }
}

const damp = THREE.MathUtils.damp

/** Moves a joint smoothly towards an angle. */
function turn(o: THREE.Object3D, x: number, y: number, z: number, dt: number, speed = 5) {
  o.rotation.x = damp(o.rotation.x, x, speed, dt)
  o.rotation.y = damp(o.rotation.y, y, speed, dt)
  o.rotation.z = damp(o.rotation.z, z, speed, dt)
}

export type Gesture = 'idle' | 'wave' | 'present' | 'exercise'

/** Drives a humanoid for one frame. `gaze` is where it should look, in its own space. */
export function poseHumanoid(h: Humanoid, gesture: Gesture, time: number, dt: number, gaze: THREE.Vector3 | null) {
  const breath = Math.sin(time * 1.4)
  h.torso.position.y = 0.86 + breath * 0.003
  const yaw = gaze ? THREE.MathUtils.clamp(Math.atan2(gaze.x, gaze.z), -1, 1) : Math.sin(time * 0.35) * 0.3
  const pitch = gaze ? THREE.MathUtils.clamp(-Math.atan2(gaze.y - 1.6, Math.hypot(gaze.x, gaze.z)), -0.3, 0.3) : 0.03
  turn(h.head, pitch, yaw * 0.75, Math.sin(time * 0.5) * 0.02, dt, 3)
  const blink = time % 4.3 < 0.12 ? 0.1 : 1
  h.eyes.scale.y = blink

  const [left, right] = h.arms // left is on -x from the robot's front view
  const rest = breath * 0.015
  let twist = yaw * 0.25
  if (gesture === 'wave') {
    const swing = Math.sin(time * 7) * 0.32
    turn(right.shoulder, -0.5, 0, 2.15, dt)
    turn(right.elbow, -0.5, 0, 0.55 + swing, dt, 14)
    turn(right.wrist, 0, 1.5, swing * 0.35, dt, 14)
  } else if (gesture === 'present') {
    turn(right.shoulder, -0.55, 0, 0.55, dt)
    turn(right.elbow, -1.05, 0, 0.35, dt)
    turn(right.wrist, 0, 1.2, 0.1, dt)
  } else if (gesture === 'exercise') {
    const phase = Math.sin(time * 1.5)
    const lift = phase * 0.5 + 0.5
    turn(right.shoulder, -lift * 1.5, 0, 0.12 + (1 - lift) * 0.9, dt)
    turn(right.elbow, -0.25 - (1 - lift) * 0.9, 0, 0, dt)
    turn(left.shoulder, -(1 - lift) * 1.5, 0, -0.12 - lift * 0.9, dt)
    turn(left.elbow, -0.25 - lift * 0.9, 0, 0, dt)
    twist = phase * 0.28
  } else {
    turn(right.shoulder, 0.05 + rest, 0, 0.13, dt)
    turn(right.elbow, -0.32, 0, 0, dt)
    turn(right.wrist, 0, 0, 0, dt)
  }
  if (gesture !== 'exercise') {
    turn(left.shoulder, 0.05 - rest, 0, -0.13, dt)
    turn(left.elbow, -0.32, 0, 0, dt)
  }
  turn(h.torso, 0, twist, 0, dt, 3)

  // Squat through hips and knees while the feet stay planted
  if (h.legs.length) {
    const bend = gesture === 'exercise' ? 0.18 + 0.2 * (Math.sin(time * 1.5 + 1.2) * 0.5 + 0.5) : 0.06
    const drop = 0.4 * (1 - Math.cos(bend)) * 2
    for (const leg of h.legs) {
      leg.hip.position.y = damp(leg.hip.position.y, 0.86 - drop, 6, dt)
      turn(leg.hip, -bend, 0, 0, dt, 6)
      turn(leg.knee, bend * 2, 0, 0, dt, 6)
    }
    h.torso.position.y = h.legs[0].hip.position.y + breath * 0.003
  }
}

/** Wheeled assistant with a tilted display; used in the lobby. */
export function createAssistant() {
  const root = new THREE.Group()
  root.add(new Batch()
    .ground(0.95, 0.95, [0, 0, 0])
    .add('graphite', lathe([[0, 0.05], [0.24, 0.05], [0.255, 0.08], [0.255, 0.2], [0.225, 0.245], [0, 0.25]]), [0, 0, 0])
    .add('glowTeal', new THREE.TorusGeometry(0.256, 0.006, 8, 64).rotateX(Math.PI / 2), [0, 0.14, 0], { shadow: false })
    .cylinder('rubber', [0.07, 0.07, 0.04], [-0.2, 0.07, 0], { rotate: [0, 0, Math.PI / 2] })
    .cylinder('rubber', [0.07, 0.07, 0.04], [0.2, 0.07, 0], { rotate: [0, 0, Math.PI / 2] })
    .add('ceramic', lathe([[0, 0.24], [0.15, 0.245], [0.12, 0.42], [0.1, 0.7], [0.11, 0.86], [0, 0.88]]).scale(1.15, 1, 0.75), [0, 0, 0])
    .cylinder('black', [0.052, 0.06, 0.06], [0, 0.25, 0.17])
    .soft('walnut', [0.36, 0.03, 0.26], [0, 0.62, 0.1], 0.012)
    .build())
  const head = joint(root, 0, 0.95, 0.02, new Batch().soft('ceramic', [0.4, 0.27, 0.05], [0, -0.135, 0], 0.024).soft('black', [0.37, 0.24, 0.02], [0, -0.12, 0.02], 0.009))
  head.rotation.x = -0.35
  const face = plane(0.35, 0.22, screenMaterial(350, 220, (ctx, w, h, t) => {
    ctx.fillStyle = '#0a1226'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#3cc4c7'
    const open = t % 5 < 0.15 ? 3 : 20
    for (const x of [118, 232]) { ctx.beginPath(); ctx.ellipse(x, 88, 14, open, 0, 0, 7); ctx.fill() }
    ctx.fillStyle = '#f4efe4'
    ctx.font = '500 24px "Inter Variable", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Follow me around', w / 2, 168)
  }, { zone: 'lobby' }))
  face.position.z = 0.0315
  head.add(face)
  return { root, head }
}

/** Low autonomous carrier for moving parts around the robotics lab. */
export function createCarrier() {
  const root = new THREE.Group()
  root.add(new Batch()
    .ground(1.25, 1.6, [0, 0, 0])
    .soft('graphite', [0.72, 0.2, 1.04], [0, 0.06, 0], 0.07)
    .soft('gold', [0.735, 0.03, 1.055], [0, 0.13, 0], 0.012)
    .soft('black', [0.4, 0.08, 0.02], [0, 0.17, 0.515], 0.008)
    .box('glowTeal', [0.3, 0.012, 0.012], [0, 0.2, 0.525], { shadow: false })
    .cylinder('black', [0.055, 0.06, 0.07], [0, 0.26, 0.4])
    .build())
  const deck = joint(root, 0, 0.27, -0.08, new Batch()
    .soft('steel', [0.62, 0.035, 0.72], [0, 0, 0], 0.012)
    .soft('navy', [0.24, 0.17, 0.3], [-0.15, 0.035, 0.15], 0.015)
    .soft('clay', [0.24, 0.12, 0.3], [0.15, 0.035, 0.15], 0.015)
    .soft('white', [0.52, 0.14, 0.26], [0, 0.035, -0.18], 0.015))
  return { root, deck }
}
