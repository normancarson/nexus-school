import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Clickable } from '../robots/Robots'
import { useCampus } from '../store'
import { Batch, instances, repeat, type Placement } from '../world/batch'
import { backdrop, DISPLAY, drawEmblem, INK, label, plane, screenMaterial, sign, wrap } from '../world/screens'
import { SEAT_EYE } from '../world/tour'
import { CHAIR } from '../student/route'

const COLUMNS = [16.6, 19.8, 23, 26.2, 29.4]
const ROWS = [-34.4, -31.9, -29.4, -27]
const SEAT: [number, number] = [SEAT_EYE[0], -26.2]

export function Classroom({ onSit }: { onSit: () => void }) {
  const room = useMemo(buildClassroom, [])
  const open = useCampus((s) => s.open)
  const voices = useMemo(testimonialWall, [])
  return (
    <group>
      <primitive object={room} />
      <StudentChair onSit={onSit} />
      <Clickable position={[12.18, 2.35, -31.6]} rotation={[0, Math.PI / 2, 0]} onSelect={() => open({ kind: 'testimonials' })}>
        <primitive object={voices} />
      </Clickable>
    </group>
  )
}

/** Chair facing -z, origin on the floor under the seat. */
function chair(b: Batch, shell: 'fabric' | 'fabricBlue') {
  b.soft(shell, [0.46, 0.045, 0.44], [0, 0.44, 0], 0.022)
  b.soft(shell, [0.45, 0.36, 0.035], [0, 0.56, 0.225], 0.017, { rotate: [0.14, 0, 0] })
  for (const x of [-0.2, 0.2]) {
    b.cylinder('graphite', [0.012, 0.012, 0.45], [x, 0, -0.17], { rotate: [-0.06, 0, 0] }, 10)
    b.cylinder('graphite', [0.012, 0.012, 0.86], [x, 0, 0.21], { rotate: [0.07, 0, 0] }, 10)
  }
  b.ground(0.85, 0.85, [0, 0, 0])
  return b
}

/** The chair the student robot pulls out and sits on. */
export const studentChair = () => chair(new Batch(), 'fabricBlue').build()

function buildClassroom() {
  const desk = new Batch()
  desk.soft('wood', [1.5, 0.035, 0.62], [0, 0.72, 0], 0.012)
  desk.soft('graphite', [1.3, 0.3, 0.02], [0, 0.4, -0.25], 0.006)
  for (const x of [-0.68, 0.68]) desk.soft('graphite', [0.04, 0.72, 0.05], [x, 0, 0.02], 0.01).soft('graphite', [0.05, 0.03, 0.56], [x, 0, 0], 0.01)
  desk.soft('steel', [0.33, 0.014, 0.23], [0, 0.757, -0.03], 0.005).soft('black', [0.33, 0.215, 0.01], [0, 0.762, -0.17], 0.004, { rotate: [-0.3, 0, 0] })
  desk.soft('white', [0.15, 0.012, 0.21], [0.42, 0.757, 0.02], 0.003).soft('clay', [0.012, 0.012, 0.15], [0.53, 0.757, 0.02], 0.004)
  desk.ground(1.9, 1.1, [0, 0, 0])
  const places: Placement[] = ROWS.flatMap((z) => COLUMNS.map((x): Placement => ({ at: [x, 0, z] })))
  const seats = places.map((p): Placement => ({ at: [p.at[0], 0, p.at[2] + 0.8] })).filter((p) => !((p.at[0] === SEAT[0] || p.at[0] === CHAIR.x) && Math.abs(p.at[2] - SEAT[1]) < 0.1))

  const b = new Batch()
  // Teaching wall
  b.box('walnut', [21.4, 4.7, 0.1], [23, 0.15, -39.78])
  b.soft('black', [7.5, 3.95, 0.1], [23, 0.78, -39.68], 0.03)
  for (const x of [15.6, 30.4]) b.soft('white', [3.6, 1.9, 0.06], [x, 1, -39.68], 0.02)
  b.box('steel', [3.6, 0.04, 0.1], [15.6, 0.96, -39.62]).box('steel', [3.6, 0.04, 0.1], [30.4, 0.96, -39.62])
  // Platform, lecturer's desk and lectern
  b.soft('wood', [14, 0.16, 3.4], [23, 0, -38], 0.015)
  b.soft('walnut', [2.5, 0.05, 0.85], [28.4, 0.92, -37.5], 0.015).soft('walnut', [2.3, 0.76, 0.05], [28.4, 0.16, -37.15], 0.01)
  for (const x of [27.25, 29.55]) b.soft('walnut', [0.06, 0.76, 0.78], [x, 0.16, -37.5], 0.01)
  b.soft('black', [0.56, 0.34, 0.02], [28.1, 1.05, -37.42], 0.008).soft('steel', [0.2, 0.012, 0.14], [28.1, 0.97, -37.42], 0.004)
  b.cylinder('clay', [0.05, 0.04, 0.1], [29.1, 0.97, -37.5])
  b.soft('fabricBlue', [0.5, 0.08, 0.48], [28.4, 0.6, -38.35], 0.035).soft('fabricBlue', [0.48, 0.5, 0.06], [28.4, 0.76, -38.6], 0.03).cylinder('steel', [0.03, 0.2, 0.44], [28.4, 0.16, -38.35])
  // Bookcase and a 3D printer at the back
  for (const y of [0.1, 0.55, 1, 1.45]) {
    b.soft('wood', [3, 0.035, 0.36], [30.6, y, -20.42], 0.006)
    if (y < 1.4) for (let i = 0; i < 17; i++) {
      const h = 0.24 + ((i * 7 + y * 100) % 5) * 0.028
      b.box((['navy', 'clay', 'fabric', 'white', 'graphite'] as const)[(i * 3 + Math.round(y * 7)) % 5], [0.05 + (i % 3) * 0.012, h, 0.24], [29.35 + i * 0.152, y + 0.035, -20.42])
    }
  }
  for (const x of [29.1, 32.1]) b.soft('wood', [0.04, 1.5, 0.36], [x, 0, -20.42], 0.006)
  // Ceiling projector and speakers
  b.soft('white', [0.42, 0.14, 0.34], [23, 4.75, -32], 0.04).cylinder('steel', [0.02, 0.02, 0.5], [23, 4.88, -32], { shadow: false })
  for (const x of [18.6, 27.4]) b.soft('black', [0.26, 0.5, 0.22], [x, 3.6, -39.6], 0.03)

  const group = b.build()
  const laptop = screenMaterial(330, 210, (ctx, w, h) => {
    backdrop(ctx, w, h, '#123064', '#06142b')
    const ew = drawEmblem(ctx, 26, 26, 34)
    label(ctx, 'NIIT Unified', 26 + ew + 16, 52, 26, { weight: 700 })
    label(ctx, 'Continue learning', 22, 108, 21, { color: INK.gold })
    ctx.fillStyle = INK.line
    for (const [x, y, bw] of [[22, 130, 130], [22, 152, 100], [186, 94, 122], [186, 134, 122]]) ctx.fillRect(x, y, bw, x > 100 ? 30 : 10)
  })
  // Lids lean back; the display sits just in front of the lid
  const screens = instances(new THREE.PlaneGeometry(0.31, 0.195).translate(0, 0.108, 0.014).rotateX(-0.3), laptop, places.map((p): Placement => ({ at: [p.at[0], 0.762, p.at[2] - 0.17] })))
  group.add(screens, repeat(desk, places), repeat(chair(new Batch(), 'fabricBlue'), seats))

  const main = plane(7.3, 3.76, screenMaterial(1460, 752, lesson, { zone: 'classroom' }))
  main.position.set(23, 2.755, -39.62)
  const left = plane(3.5, 1.8, screenMaterial(1050, 540, (ctx, w, h) => board(ctx, w, h, 'How you learn here', ['Online coursework with your university', 'Scheduled sessions on campus', 'AI tools in every subject', 'A mentor who knows your progress'])))
  left.position.set(15.6, 1.95, -39.64)
  const right = plane(3.5, 1.8, screenMaterial(1050, 540, (ctx, w, h) => board(ctx, w, h, 'Around the classroom', ['Cohort learning groups', 'Weekly workshops', 'Project rooms and the AI lab', 'Hackathons and pitch nights'])))
  right.position.set(30.4, 1.95, -39.64)
  group.add(main, left, right)
  return group
}

function board(ctx: CanvasRenderingContext2D, w: number, h: number, title: string, rows: string[]) {
  ctx.fillStyle = '#fbf8f0'
  ctx.fillRect(0, 0, w, h)
  label(ctx, title, 50, 96, 60, { font: DISPLAY, color: '#0b1f4d' })
  rows.forEach((r, i) => {
    ctx.fillStyle = '#d4a437'
    ctx.save()
    ctx.translate(64, 188 + i * 88)
    ctx.rotate(Math.PI / 4)
    ctx.fillRect(-10, -10, 20, 20)
    ctx.restore()
    label(ctx, r, 102, 202 + i * 88, 42, { color: '#202735' })
  })
}

/** The main screen introduces the real platform. It never shows a made-up student account. */
function lesson(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  backdrop(ctx, w, h, '#123064', '#06142b')
  const ew = drawEmblem(ctx, 80, 72, 108)
  label(ctx, 'NIIT', 80 + ew + 46, 148, 64, { weight: 700 })
  label(ctx, 'Unified', 80 + ew + 196, 148, 64, { weight: 700, color: INK.gold })
  ctx.font = `500 82px ${DISPLAY}`
  ctx.fillStyle = INK.text
  wrap(ctx, 'Your lessons continue online', 80, 314, 800, 92)
  ctx.font = '400 34px "Inter Variable", sans-serif'
  ctx.fillStyle = INK.soft
  wrap(ctx, 'Courses, assignments, grades and facilitator support live on the NIIT Unified platform.', 80, 504, 740, 50)
  label(ctx, 'niitunified.space', 80, 672, 42, { color: INK.gold, weight: 600 })
  // What the platform connects
  const items = ['Courses', 'Assignments', 'Facilitators', 'Progress', 'Resources']
  const c: [number, number] = [1120, 376]
  items.forEach((item, i) => {
    const a = (i / items.length) * Math.PI * 2 - Math.PI / 2
    const [x, y] = [c[0] + Math.cos(a) * 205, c[1] + Math.sin(a) * 238]
    ctx.strokeStyle = INK.line
    ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(...c); ctx.lineTo(x, y); ctx.stroke()
    const p = (t * 0.28 + i * 0.2) % 1
    ctx.fillStyle = INK.gold
    ctx.beginPath(); ctx.arc(c[0] + (x - c[0]) * p, c[1] + (y - c[1]) * p, 8, 0, 7); ctx.fill()
    ctx.fillStyle = '#1b3a78'
    ctx.beginPath(); ctx.roundRect(x - 112, y - 36, 224, 72, 36); ctx.fill()
    label(ctx, item, x, y + 12, 33, { align: 'center', weight: 600 })
  })
  ctx.fillStyle = INK.gold
  ctx.beginPath(); ctx.arc(...c, 66, 0, 7); ctx.fill()
  label(ctx, 'You', c[0], c[1] + 14, 42, { align: 'center', color: '#0a1020', weight: 700 })
}

/** The chair visitors can sit in, marked by a ring on the floor. */
function StudentChair({ onSit }: { onSit: () => void }) {
  const object = useMemo(() => chair(new Batch(), 'fabric').build(), [])
  const ring = useRef<THREE.Mesh>(null!)
  const seated = useCampus((s) => s.seated)
  useFrame(({ clock }) => {
    const pulse = useCampus.getState().reducedMotion ? 0.5 : Math.sin(clock.elapsedTime * 2) * 0.5 + 0.5
    ;(ring.current.material as THREE.MeshBasicMaterial).opacity = 0.45 + pulse * 0.5
  })
  return (
    <Clickable position={[SEAT[0], 0, SEAT[1]]} onSelect={onSit}>
      <primitive object={object} visible={!seated} />
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} visible={!seated}>
        <ringGeometry args={[0.43, 0.48, 48]} />
        <meshBasicMaterial color="#ffc94a" transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.5, 0.05]}>
        <boxGeometry args={[0.6, 1, 0.65]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </Clickable>
  )
}

function testimonialWall() {
  const group = new THREE.Group()
  group.add(new Batch().soft('black', [6.4, 2.8, 0.08], [0, -1.4, 0], 0.03).build())
  const people = [
    ['Oliver U.', 'BSc in IT', 'The AI lab honestly changed how I approach studying.'],
    ['Deborah U.', 'BSc in Applied Health Science', 'The mentors push you to apply what you learn.'],
    ['Rosemary R.', 'Applied Health Science', 'I never imagined I could earn an international degree from Rwanda.'],
  ]
  const display = plane(6.26, 2.66, screenMaterial(1252, 532, (ctx, w, h) => {
    backdrop(ctx, w, h)
    label(ctx, 'Students in their own words', 50, 82, 46, { font: DISPLAY })
    people.forEach(([name, course, quote], i) => {
      const x = 50 + i * 396
      ctx.fillStyle = INK.gold
      ctx.fillRect(x, 130, 52, 4)
      ctx.font = `440 34px ${DISPLAY}`
      ctx.fillStyle = INK.text
      wrap(ctx, `“${quote}”`, x, 190, 340, 44)
      label(ctx, name, x, 436, 29, { weight: 650 })
      label(ctx, course, x, 474, 23, { color: INK.soft })
    })
  }))
  display.position.z = 0.045
  const title = sign('Student voices', 0.36, { color: '#0b1f4d', weight: 600 })
  title.position.y = 1.65
  group.add(display, title)
  return group
}
