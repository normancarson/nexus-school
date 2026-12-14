import * as THREE from 'three'
import { capsule, joint, lathe } from '../robots/humanoid'
import { Batch } from '../world/batch'
import { drawEmblem, plane, screenMaterial } from '../world/screens'

/** Proportions in metres. The student stands about 1.66 m tall. */
export const HIP = 0.84
export const THIGH = 0.385
export const SHIN = 0.37
export const ANKLE = 0.085
export const UPPER_ARM = 0.255
export const FOREARM = 0.25
export const SEATED_HIP = 0.58

export interface Limb { upper: THREE.Group; lower: THREE.Group; end: THREE.Group }
export interface Body {
  root: THREE.Group
  hips: THREE.Group
  torso: THREE.Group
  head: THREE.Group
  /** [on +x, on -x], seen from the front: right and left of the picture. */
  arms: [Limb, Limb]
  legs: [Limb, Limb]
  face: (time: number, mouth: number, happy: boolean) => void
}

/** Triangles from imigongo, the Rwandan relief art used throughout the campus. */
function imigongoBand() {
  const el = document.createElement('canvas')
  el.width = 512
  el.height = 64
  const ctx = el.getContext('2d')!
  ctx.fillStyle = '#f1efea'
  ctx.fillRect(0, 0, 512, 64)
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = '#0e1a3a'
    ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x + 32, 6); ctx.lineTo(x + 64, 64); ctx.fill()
    ctx.fillStyle = '#d4a437'
    ctx.beginPath(); ctx.moveTo(x + 16, 64); ctx.lineTo(x + 32, 36); ctx.lineTo(x + 48, 64); ctx.fill()
  }
  const texture = new THREE.CanvasTexture(el)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.repeat.x = 2
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 })
}

function patch(size: number) {
  return plane(size * 0.9, size, screenMaterial(144, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    drawEmblem(ctx, 14, 14, 128)
  }, { transparent: true, brightness: 0.85 }))
}

/** An LED face behind a dark visor: eyes that blink and a mouth that follows the voice. */
function makeFace(head: THREE.Group) {
  const [w, h] = [320, 224]
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  const ctx = el.getContext('2d')!
  const texture = new THREE.CanvasTexture(el)
  texture.colorSpace = THREE.SRGBColorSpace
  const visor = new THREE.SphereGeometry(0.1475, 48, 32, Math.PI * 0.19, Math.PI * 0.62, Math.PI * 0.3, Math.PI * 0.42).scale(0.98, 0.98, 0.98)
  const face = new THREE.Mesh(visor, new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color(1.5, 1.5, 1.5) }))
  face.position.y = 0.135
  const shine = new THREE.Mesh(visor.clone().scale(1.008, 1.008, 1.008), new THREE.MeshStandardMaterial({ color: '#05070d', roughness: 0.12, transparent: true, opacity: 0.05, depthWrite: false }))
  shine.position.y = 0.135
  head.add(face, shine)
  let shown = ''
  return (time: number, mouth: number, happy: boolean) => {
    const shut = time % 4.1 < 0.13
    const open = Math.round(mouth * 6)
    const key = `${shut}${open}${happy}`
    if (key === shown) return
    shown = key
    ctx.fillStyle = '#080d18'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = ctx.fillStyle = '#5fe3e4'
    ctx.lineCap = 'round'
    ctx.lineWidth = 11
    for (const x of [104, 216]) {
      ctx.beginPath()
      if (shut) { ctx.moveTo(x - 19, 92); ctx.lineTo(x + 19, 92); ctx.stroke() }
      else if (happy) { ctx.arc(x, 103, 22, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke() }
      else { ctx.ellipse(x, 88, 20, 29, 0, 0, 7); ctx.fill() }
    }
    ctx.strokeStyle = ctx.fillStyle = '#f2c14e'
    ctx.lineWidth = 8
    ctx.beginPath()
    if (open > 0) { ctx.ellipse(160, 150, 21, 3 + open * 3, 0, 0, 7); ctx.fill() }
    else { ctx.arc(160, 128, 30, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke() }
    texture.needsUpdate = true
  }
}

/**
 * The NIIT student: ceramic shell, a varsity jacket in institutional navy with
 * gold trim, headphones, trainers, and a backpack that carries the emblem.
 */
export function createStudent(): Body {
  const root = new THREE.Group()
  root.add(new Batch().ground(0.95, 0.95, [0, 0, 0]).build())
  const oval = (profile: [number, number][], depth = 0.76) => lathe(profile).scale(1, 1, depth)

  const hips = joint(root, 0, HIP, 0, new Batch()
    .add('graphite', oval([[0, -0.085], [0.09, -0.08], [0.135, -0.02], [0.14, 0.05], [0.12, 0.09], [0, 0.1]], 0.8), [0, 0, 0]))

  const torso = joint(hips, 0, 0.06, 0, new Batch()
    .add('navy', oval([[0, 0.02], [0.148, 0.025], [0.152, 0.07], [0.17, 0.19], [0.186, 0.31], [0.182, 0.385], [0.145, 0.445], [0.085, 0.475], [0, 0.48]]), [0, 0, 0])
    // Collar, neck and the front zip
    .add('ceramic', new THREE.TorusGeometry(0.078, 0.022, 14, 40).rotateX(Math.PI / 2).scale(1, 1, 0.84), [0, 0.472, 0.002])
    .add('gold', new THREE.TorusGeometry(0.093, 0.0055, 10, 48).rotateX(Math.PI / 2).scale(1, 1, 0.84), [0, 0.456, 0.002])
    .add('graphite', new THREE.CylinderGeometry(0.044, 0.05, 0.11, 24), [0, 0.51, 0])
    .add('gold', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(([[0.152, 0.075], [0.17, 0.19], [0.186, 0.31], [0.182, 0.385], [0.145, 0.445]] as const).map(([radius, y]) => new THREE.Vector3(0, y, radius * 0.76 + 0.001))), 40, 0.0042, 8), [0, 0, 0])
    .add('gold', new THREE.TorusGeometry(0.1525, 0.0045, 8, 56).rotateX(Math.PI / 2).scale(1, 1, 0.76), [0, 0.078, 0])
    // Backpack with straps
    .soft('navy', [0.25, 0.31, 0.085], [0, 0.11, -0.172], 0.04)
    .soft('navy', [0.2, 0.13, 0.04], [0, 0.12, -0.222], 0.018)
    .soft('gold', [0.19, 0.006, 0.006], [0, 0.262, -0.2155], 0.003)
    .soft('gold', [0.15, 0.005, 0.006], [0, 0.222, -0.243], 0.002)
    .add('graphite', new THREE.TorusGeometry(0.03, 0.006, 8, 24, Math.PI), [0, 0.415, -0.17])
    .add('fabric', new THREE.TorusGeometry(0.128, 0.015, 8, 30, Math.PI * 1.05).scale(0.35, 1.18, 1).rotateY(-Math.PI / 2), [-0.105, 0.285, -0.005])
    .add('fabric', new THREE.TorusGeometry(0.128, 0.015, 8, 30, Math.PI * 1.05).scale(0.35, 1.18, 1).rotateY(-Math.PI / 2), [0.105, 0.285, -0.005]))
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.1525, 0.1505, 0.048, 56, 1, true).scale(1, 1, 0.765), imigongoBand())
  hem.position.y = 0.049
  const chest = patch(0.085)
  chest.position.set(0.078, 0.31, 0.1335)
  chest.rotation.set(-0.06, 0.4, 0)
  const back = patch(0.15)
  back.position.set(0, 0.335, -0.2165)
  back.rotation.y = Math.PI
  torso.add(hem, chest, back)

  const head = joint(torso, 0, 0.535, 0, new Batch()
    .add('ceramic', new THREE.SphereGeometry(0.1425, 48, 36), [0, 0.135, 0])
    .add('graphite', new THREE.CylinderGeometry(0.05, 0.062, 0.03, 28), [0, 0.004, 0])
    .add('gold', new THREE.TorusGeometry(0.1435, 0.004, 8, 64, Math.PI).rotateY(Math.PI / 2).scale(1, 1, 1), [0, 0.135, -0.018])
    // Headphones
    .add('navy', new THREE.TorusGeometry(0.153, 0.0115, 12, 48, Math.PI), [0, 0.14, -0.022])
    .add('navy', new THREE.CylinderGeometry(0.05, 0.054, 0.034, 32).rotateZ(Math.PI / 2), [0.15, 0.13, -0.022])
    .add('navy', new THREE.CylinderGeometry(0.054, 0.05, 0.034, 32).rotateZ(Math.PI / 2), [-0.15, 0.13, -0.022])
    .add('glowGold', new THREE.TorusGeometry(0.031, 0.0036, 8, 36).rotateY(Math.PI / 2), [0.1675, 0.13, -0.022], { shadow: false })
    .add('glowGold', new THREE.TorusGeometry(0.031, 0.0036, 8, 36).rotateY(Math.PI / 2), [-0.1675, 0.13, -0.022], { shadow: false }))
  const face = makeFace(head)

  const arms = [1, -1].map((side): Limb => {
    const upper = joint(torso, side * 0.2, 0.375, 0, new Batch()
      .add('navy', new THREE.SphereGeometry(0.066, 28, 20), [-side * 0.006, 0.002, 0])
      .add('ceramic', capsule(0.047, UPPER_ARM - 0.09), [0, -UPPER_ARM / 2 - 0.005, 0])
      .add('gold', new THREE.TorusGeometry(0.0475, 0.0038, 8, 36).rotateX(Math.PI / 2), [0, -0.085, 0])
      .add('gold', new THREE.TorusGeometry(0.0475, 0.0038, 8, 36).rotateX(Math.PI / 2), [0, -0.102, 0]))
    const lower = joint(upper, 0, -UPPER_ARM, 0, new Batch()
      .add('ceramic', new THREE.SphereGeometry(0.046, 24, 18), [0, 0, 0])
      .add('ceramic', new THREE.CylinderGeometry(0.0455, 0.038, 0.17, 28), [0, -0.085, 0])
      .add('navy', new THREE.CylinderGeometry(0.041, 0.041, 0.034, 28), [0, -0.186, 0])
      .add('gold', new THREE.TorusGeometry(0.0412, 0.003, 8, 32).rotateX(Math.PI / 2), [0, -0.186, 0])
      .add('graphite', new THREE.CylinderGeometry(0.024, 0.024, 0.05, 18), [0, -0.22, 0]))
    const hand = new Batch().soft('graphite', [0.036, 0.08, 0.074], [0, -0.085, 0], 0.016)
    for (let f = 0; f < 4; f++) {
      const at = -0.027 + f * 0.018
      const l = f === 0 || f === 3 ? 0.034 : 0.042
      hand.add('graphite', capsule(0.008, l), [-side * 0.003, -0.104, at], { rotate: [0, 0, -side * 0.14] })
      hand.add('ceramic', capsule(0.0075, l * 0.65), [-side * 0.012, -0.145, at], { rotate: [0, 0, -side * 0.36] })
    }
    hand.add('graphite', capsule(0.009, 0.036), [-side * 0.006, -0.055, 0.047], { rotate: [-0.7, 0, 0] })
    return { upper, lower, end: joint(lower, 0, -FOREARM, 0, hand) }
  }) as [Limb, Limb]

  const legs = [1, -1].map((side): Limb => {
    const upper = joint(root, side * 0.088, HIP, 0, new Batch()
      .add('graphite', new THREE.SphereGeometry(0.075, 24, 18), [0, 0, 0])
      .add('navy', new THREE.CylinderGeometry(0.074, 0.058, THIGH - 0.05, 30), [0, -THIGH / 2, 0])
      .add('gold', new THREE.TorusGeometry(0.0595, 0.0035, 8, 36).rotateX(Math.PI / 2), [0, -THIGH + 0.045, 0]))
    const lower = joint(upper, 0, -THIGH, 0, new Batch()
      .add('graphite', new THREE.SphereGeometry(0.0555, 24, 18), [0, 0, 0])
      .soft('ceramic', [0.07, 0.08, 0.03], [0, -0.04, 0.042], 0.014)
      .add('ceramic', new THREE.CylinderGeometry(0.056, 0.042, SHIN - 0.08, 30), [0, -SHIN / 2 - 0.005, 0])
      .add('graphite', new THREE.SphereGeometry(0.04, 20, 14), [0, -SHIN, 0]))
    // Trainers: the origin is the ankle and the sole is ANKLE below it
    const end = joint(lower, 0, -SHIN, 0, new Batch()
      .soft('navy', [0.092, 0.075, 0.13], [0, -0.068, -0.008], 0.032)
      .soft('white', [0.096, 0.05, 0.245], [0, -0.07, 0.04], 0.024)
      .soft('gold', [0.099, 0.012, 0.1], [0, -0.05, 0.005], 0.005)
      .soft('ceramic', [0.102, 0.022, 0.262], [0, -0.085, 0.04], 0.01))
    return { upper, lower, end }
  }) as [Limb, Limb]

  root.traverse((o) => (o.castShadow = false)) // the sun's shadow map is only redrawn when the view changes
  return { root, hips, torso, head, arms, legs, face }
}
