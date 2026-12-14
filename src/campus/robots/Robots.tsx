import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { live, useCampus, type RobotId } from '../store'
import { ARM, solveArm } from '../world/arm'
import { Batch } from '../world/batch'
import type { Vec3, ZoneId } from '../world/layout'
import { VISIBLE_FROM, wallAlong } from '../world/layout'
import { createAssistant, createCarrier, createHumanoid, poseHumanoid, type Gesture } from './humanoid'

/** Makes its contents clickable with a pointer cursor. Every action also has a button in the DOM. */
export function Clickable({ onSelect, children, ...group }: { onSelect: () => void; children: ReactNode; position?: Vec3; rotation?: Vec3 }) {
  // The raycaster also hits things in hidden rooms and behind walls
  const reachable = (e: ThreeEvent<MouseEvent>) => wallAlong(live.x, live.z, e.point.x, e.point.z, true) > 0.97
  const enter = (e: ThreeEvent<PointerEvent>) => {
    if (!reachable(e)) return
    e.stopPropagation()
    document.body.style.cursor = 'pointer'
  }
  return (
    <group
      {...group}
      onClick={(e) => {
        if (e.delta > 6 || !reachable(e)) return // a drag looks around instead
        e.stopPropagation()
        onSelect()
      }}
      onPointerOver={enter}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {children}
    </group>
  )
}

/** Moving objects stay out of the sun's shadow map, which is only redrawn when the view changes. */
function moving<T extends { root: THREE.Object3D }>(robot: T): T {
  robot.root.traverse((o) => (o.castShadow = false))
  return robot
}

const showing = (zone: ZoneId) => VISIBLE_FROM[useCampus.getState().zone].includes(zone)

/** Seconds since a demonstration was last requested, or Infinity. */
function useDemoClock(id: RobotId) {
  const count = useCampus((s) => s.demos[id])
  const elapsed = useRef(Infinity)
  useEffect(() => {
    if (count) elapsed.current = 0
  }, [count])
  return elapsed
}

function select(id: RobotId) {
  const { demo, open } = useCampus.getState()
  demo(id)
  open({ kind: 'robot', id })
}

const visitor = new THREE.Vector3()

export function ReceptionRobot({ position, rotation }: { position: Vec3; rotation: Vec3 }) {
  const robot = useMemo(() => moving(createHumanoid('base')), [])
  const greeted = useRef(Infinity)
  const panel = useCampus((s) => s.panel?.kind === 'reception')
  useFrame(({ clock }, dt) => {
    if (!showing('lobby')) return
    const still = useCampus.getState().reducedMotion
    robot.root.parent!.worldToLocal(visitor.set(live.x, 1.6, live.z))
    const near = visitor.length() < 11 && visitor.z > 0
    if (near && greeted.current === Infinity) greeted.current = 0
    if (!near) greeted.current = Infinity
    greeted.current += dt
    const gesture: Gesture = still ? 'idle' : panel ? 'present' : greeted.current < 3.4 ? 'wave' : 'idle'
    poseHumanoid(robot, gesture, still ? 0.5 : clock.elapsedTime, Math.min(dt, 0.05), near ? visitor : null)
  })
  return (
    <Clickable position={position} rotation={rotation} onSelect={() => useCampus.getState().open({ kind: 'reception' })}>
      <primitive object={robot.root} />
    </Clickable>
  )
}

export function LabHumanoid({ position, rotation }: { position: Vec3; rotation: Vec3 }) {
  const robot = useMemo(() => moving(createHumanoid('legs')), [])
  const clock = useDemoClock('humanoid')
  useFrame((state, dt) => {
    if (!showing('robotics')) return
    const still = useCampus.getState().reducedMotion
    clock.current += dt
    const t = clock.current
    const gesture: Gesture = t < 2.6 ? 'wave' : t < 15 ? 'exercise' : 'idle'
    robot.root.parent!.worldToLocal(visitor.set(live.x, 1.6, live.z))
    poseHumanoid(robot, gesture, still && t > 15 ? 0.5 : state.clock.elapsedTime, Math.min(dt, 0.05), visitor.length() < 12 ? visitor : null)
  })
  return (
    <Clickable position={position} rotation={rotation} onSelect={() => select('humanoid')}>
      <primitive object={robot.root} />
    </Clickable>
  )
}

/** Follows a closed loop of points, slowing to a stop when the visitor is in the way. */
function useRoute(points: [number, number][], speed: number) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.35), [points])
  const length = useMemo(() => curve.getLength(), [curve])
  const state = useRef({ travelled: 0, speed: 0 })
  return (object: THREE.Object3D, dt: number, boost = 1) => {
    const s = state.current
    const ahead = curve.getPointAt(((s.travelled + 0.7) / length) % 1, visitor)
    const blocked = Math.hypot(ahead.x - live.x, ahead.z - live.z) < 1.4 || useCampus.getState().reducedMotion
    s.speed = THREE.MathUtils.damp(s.speed, blocked ? 0 : speed * boost, 2.5, dt)
    s.travelled = (s.travelled + s.speed * dt) % length
    const u = s.travelled / length
    curve.getPointAt(u, object.position)
    const d = curve.getTangentAt(u, visitor)
    object.rotation.y = Math.atan2(d.x, d.z)
    return s.speed
  }
}

const LOBBY_LOOP: [number, number][] = [[-4.5, -10.4], [-4.6, -4], [-1, -3.2], [4.8, -4], [5, -8], [4.6, -11.4], [0, -11.8]]

export function CampusAssistant() {
  const robot = useMemo(() => moving(createAssistant()), [])
  const follow = useRoute(LOBBY_LOOP, 0.55)
  const clock = useDemoClock('assistant')
  const spin = useRef(0)
  useFrame((_, dt) => {
    if (!showing('lobby')) return
    clock.current += dt
    follow(robot.root, Math.min(dt, 0.05), clock.current < 8 ? 1.9 : 1)
    // Turn the display towards a visitor who is close by
    const a = Math.atan2(live.x - robot.root.position.x, live.z - robot.root.position.z) - robot.root.rotation.y
    const near = Math.hypot(live.x - robot.root.position.x, live.z - robot.root.position.z) < 4
    const target = near ? THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.4, 1.4) : 0
    spin.current = THREE.MathUtils.damp(spin.current, target, 3, dt)
    robot.head.rotation.set(-0.35, spin.current, 0, 'YXZ')
  })
  return (
    <Clickable onSelect={() => select('assistant')}>
      <primitive object={robot.root} />
    </Clickable>
  )
}

export const CARRIER_LOOP: [number, number][] = [[-21.6, -4], [-21.2, -10], [-21.8, -16.4], [-26, -17.6], [-30.4, -12.6], [-31, -8], [-29.8, -4], [-25.5, -2.9]]

export function Carrier() {
  const robot = useMemo(() => moving(createCarrier()), [])
  const follow = useRoute(CARRIER_LOOP, 0.7)
  const clock = useDemoClock('carrier')
  useFrame((_, dt) => {
    if (!showing('robotics')) return
    clock.current += dt
    const lifting = clock.current < 5
    follow(robot.root, Math.min(dt, 0.05), lifting ? 0 : clock.current < 16 ? 1.7 : 1)
    robot.deck.position.y = THREE.MathUtils.damp(robot.deck.position.y, lifting && clock.current < 3.4 ? 0.5 : 0.27, 3, dt)
  })
  return (
    <Clickable onSelect={() => select('carrier')}>
      <primitive object={robot.root} />
    </Clickable>
  )
}

/* ---- Robotic arm ---- */

const PART = 0.16
const PICK: Vec3[] = [[1.12, 0, 0.42], [1.12, 0, 0], [1.12, 0, -0.42]]
const PLACE: Vec3[] = [[-1.02, 0, 0.36], [-1.02, PART, 0.36], [-1.02, PART * 2, 0.36]]
const HOVER = 0.5

/** Moves for one full cycle: stack three parts, then return them. */
interface Step { to: Vec3; seconds: number; carry: number | null; grip: number }
const CYCLE: Step[] = [0, 1, 2].flatMap((i) => move(i, PICK[i], PLACE[i])).concat([2, 1, 0].flatMap((i) => move(i, PLACE[i], PICK[i])))

function move(part: number, from: Vec3, to: Vec3): Step[] {
  const above = (p: Vec3): Vec3 => [p[0], p[1] + HOVER, p[2]]
  const top = (p: Vec3): Vec3 => [p[0], p[1] + PART * 0.75, p[2]]
  return [
    { to: above(from), seconds: 1.3, carry: null, grip: 1 },
    { to: top(from), seconds: 0.7, carry: null, grip: 1 },
    { to: top(from), seconds: 0.3, carry: part, grip: 0 },
    { to: above(from), seconds: 0.6, carry: part, grip: 0 },
    { to: above(to), seconds: 1.5, carry: part, grip: 0 },
    { to: top(to), seconds: 0.7, carry: part, grip: 0 },
    { to: top(to), seconds: 0.3, carry: null, grip: 1 },
    { to: above(to), seconds: 0.5, carry: null, grip: 1 },
  ]
}

const CYCLE_TIME = CYCLE.reduce((sum, s) => sum + s.seconds, 0)

/** Tool position, grip and where each part is at time t of the cycle. */
function cycleAt(t: number) {
  const parts = PICK.map((p) => new THREE.Vector3(p[0], p[1] + PART / 2, p[2]))
  let previous: Vec3 = CYCLE.at(-1)!.to
  let left = ((t % CYCLE_TIME) + CYCLE_TIME) % CYCLE_TIME
  const tool = new THREE.Vector3()
  for (const step of CYCLE) {
    const k = THREE.MathUtils.smootherstep(Math.min(left / step.seconds, 1), 0, 1)
    tool.set(...previous).lerp(visitor.set(...step.to), k)
    // Swing around the base instead of through it
    if (Math.abs(previous[0] - step.to[0]) > 1) {
      const r = THREE.MathUtils.lerp(Math.hypot(previous[0], previous[2]), Math.hypot(step.to[0], step.to[2]), k)
      const a0 = Math.atan2(previous[0], previous[2])
      const a1 = Math.atan2(step.to[0], step.to[2])
      const a = THREE.MathUtils.lerp(a0, a1, k)
      tool.x = Math.sin(a) * r
      tool.z = Math.cos(a) * r
      tool.y += Math.sin(k * Math.PI) * 0.22
    }
    if (step.carry !== null) parts[step.carry].set(tool.x, tool.y - PART * 0.25, tool.z)
    if (left < step.seconds) return { tool, grip: step.grip, parts }
    left -= step.seconds
    previous = step.to
  }
  return { tool, grip: 1, parts }
}

function createArm() {
  const root = new THREE.Group()
  root.add(new Batch()
    .cylinder('graphite', [0.3, 0.36, 0.12], [0, 0, 0], {}, 40)
    .cylinder('ceramic', [0.21, 0.27, 0.22], [0, 0.12, 0], {}, 40)
    .build())
  const turret = joint(root, 0.34, new Batch()
    .cylinder('graphite', [0.205, 0.205, 0.04], [0, 0, 0], {}, 40)
    .soft('ceramic', [0.3, 0.3, 0.34], [0, 0.04, 0], 0.09)
    .cylinder('gold', [0.125, 0.125, 0.36], [0, ARM.base - 0.34 - 0.18, 0], { rotate: [0, 0, Math.PI / 2] }, 32))
  const upper = joint(turret, ARM.base - 0.34, new Batch()
    .soft('ceramic', [0.17, ARM.upper + 0.06, 0.2], [0.17, -0.03, 0], 0.07)
    .cylinder('graphite', [0.1, 0.1, 0.42], [0, ARM.upper - 0.21, 0], { rotate: [0, 0, Math.PI / 2] }, 32)
    .soft('graphite', [0.03, ARM.upper * 0.6, 0.07], [0.262, ARM.upper * 0.2, 0], 0.012))
  const fore = joint(upper, ARM.upper, new Batch()
    .soft('ceramic', [0.2, 0.3, 0.22], [0, -0.13, 0], 0.08)
    .cylinder('ceramic', [0.06, 0.088, ARM.fore - 0.2], [0, 0.14, 0], {}, 28)
    .cylinder('gold', [0.067, 0.067, 0.02], [0, ARM.fore - 0.1, 0], {}, 28)
    .cylinder('graphite', [0.062, 0.062, 0.17], [0, ARM.fore - 0.085, 0], { rotate: [0, 0, Math.PI / 2] }, 28))
  const wrist = joint(fore, ARM.fore, new Batch()
    .cylinder('ceramic', [0.05, 0.055, 0.15], [0, 0.03, 0], {}, 24)
    .cylinder('steel', [0.062, 0.062, 0.03], [0, 0.18, 0], {}, 24)
    .soft('graphite', [0.24, 0.07, 0.09], [0, 0.21, 0], 0.02))
  const fingers = [-1, 1].map(() => joint(wrist, 0.28, new Batch().soft('steel', [0.022, 0.16, 0.06], [0, 0, 0], 0.006).soft('rubber', [0.012, 0.07, 0.05], [0, 0.085, 0], 0.004)))
  return { root, turret, upper, fore, wrist, fingers }
}

function joint(parent: THREE.Object3D, y: number, part: Batch) {
  const g = new THREE.Group()
  g.position.y = y
  g.add(part.build())
  parent.add(g)
  return g
}

/** A six-axis arm that stacks parts. Its joint angles come from inverse kinematics. */
export function RoboticArm({ position, rotation = [0, 0, 0], offset = 0, always = false }: { position: Vec3; rotation?: Vec3; offset?: number; always?: boolean }) {
  const { arm, parts, group } = useMemo(() => {
    const arm = createArm()
    const parts = (['clay', 'navy', 'gold'] as const).map((m) => new Batch().soft(m, [PART, PART, PART], [0, -PART / 2, 0], 0.012).build())
    const group = new THREE.Group()
    group.add(arm.root, ...parts)
    moving({ root: group })
    return { arm, parts, group }
  }, [])
  const clock = useDemoClock('arm')
  const time = useRef(offset)
  useFrame((_, dt) => {
    if (!showing('robotics')) return
    const step = Math.min(dt, 0.05)
    clock.current += step
    const demo = clock.current < CYCLE_TIME
    if (demo || (always && !useCampus.getState().reducedMotion)) time.current += step * (demo ? 1.25 : 0.7)
    else {
      // Finish the current move, then rest with the tool raised
      const rest = Math.ceil((time.current - 0.6) / CYCLE_TIME) * CYCLE_TIME
      time.current = Math.min(time.current + step, Math.max(rest, time.current))
    }
    const { tool, grip, parts: places } = cycleAt(time.current)
    const pose = solveArm(tool.x, tool.y, tool.z)
    arm.turret.rotation.y = pose.yaw
    arm.upper.rotation.x = pose.shoulder
    arm.fore.rotation.x = pose.elbow
    arm.wrist.rotation.x = pose.wrist
    arm.fingers.forEach((f, i) => (f.position.x = THREE.MathUtils.damp(f.position.x, (i ? 1 : -1) * (grip ? 0.115 : 0.092), 12, dt)))
    places.forEach((p, i) => parts[i].position.copy(p))
  })
  return (
    <Clickable position={position} rotation={rotation} onSelect={() => select('arm')}>
      <primitive object={group} />
    </Clickable>
  )
}
