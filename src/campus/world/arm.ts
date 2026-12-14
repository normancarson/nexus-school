/** Geometry of the six-axis demonstration arm, in metres. */
export const ARM = { base: 0.62, upper: 1.05, fore: 0.95, tool: 0.42 }

export interface ArmPose { yaw: number; shoulder: number; elbow: number; wrist: number }

/**
 * Inverse kinematics for a tool pointing straight down at (x, y, z) relative to
 * the arm's base. Angles are rotations about +x after the base yaw, where 0 points
 * the link straight up. Targets out of reach are clamped to the nearest reachable one.
 */
export function solveArm(x: number, y: number, z: number): ArmPose {
  const { base, upper, fore, tool } = ARM
  const reach = Math.hypot(x, z)
  const yaw = Math.atan2(x, z)
  const height = y + tool - base
  const distance = Math.min(Math.max(Math.hypot(reach, height), Math.abs(upper - fore) + 0.02), upper + fore - 0.01)
  const toTarget = Math.atan2(reach, height)
  const atShoulder = Math.acos((upper ** 2 + distance ** 2 - fore ** 2) / (2 * upper * distance))
  const atElbow = Math.acos((upper ** 2 + fore ** 2 - distance ** 2) / (2 * upper * fore))
  const shoulder = toTarget - atShoulder
  const elbow = Math.PI - atElbow
  return { yaw, shoulder, elbow, wrist: Math.PI - shoulder - elbow }
}

/** Where the tool tip ends up for a pose; the inverse of solveArm for reachable points. */
export function armTip({ yaw, shoulder, elbow, wrist }: ArmPose): [number, number, number] {
  const { base, upper, fore, tool } = ARM
  const a = shoulder
  const b = a + elbow
  const c = b + wrist
  const r = upper * Math.sin(a) + fore * Math.sin(b) + tool * Math.sin(c)
  const y = base + upper * Math.cos(a) + fore * Math.cos(b) + tool * Math.cos(c)
  return [r * Math.sin(yaw), y, r * Math.cos(yaw)]
}
