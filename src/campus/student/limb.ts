import * as THREE from 'three'

const dir = new THREE.Vector3()
const bend = new THREE.Vector3()
const hinge = new THREE.Vector3()
const along = new THREE.Vector3()
const y = new THREE.Vector3()
const z = new THREE.Vector3()
const m = new THREE.Matrix4()

/** Rotation of a limb segment whose rest direction is straight down. */
function segment(out: THREE.Quaternion, direction: THREE.Vector3) {
  y.copy(direction).negate()
  z.crossVectors(hinge, y).normalize()
  return out.setFromRotationMatrix(m.makeBasis(hinge, y, z))
}

/**
 * Bends a two-part limb so that its end reaches a point. All vectors share the
 * space of the limb's parent. `pole` is the side the joint bends towards, and
 * `sign` is 1 for knees, which bend forwards, and -1 for elbows.
 * Returns how far the end stays short of the target.
 */
export function reach(from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3, upper: number, lower: number, sign: 1 | -1, outUpper: THREE.Quaternion, outLower: THREE.Quaternion): number {
  dir.subVectors(to, from)
  const wanted = dir.length()
  const d = THREE.MathUtils.clamp(wanted, Math.abs(upper - lower) + 0.01, upper + lower - 0.001)
  dir.normalize()
  bend.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize()
  hinge.crossVectors(bend, dir).multiplyScalar(sign).normalize()
  const a = Math.acos(THREE.MathUtils.clamp((upper * upper + d * d - lower * lower) / (2 * upper * d), -1, 1))
  along.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(bend, Math.sin(a))
  segment(outUpper, along)
  // From the middle joint to the end
  bend.copy(dir).multiplyScalar(d).addScaledVector(along, -upper).normalize()
  segment(outLower, bend)
  outLower.premultiply(outUpper.clone().invert())
  return Math.max(0, wanted - d)
}
