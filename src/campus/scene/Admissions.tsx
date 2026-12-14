import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Clickable } from '../robots/Robots'
import { useCampus } from '../store'
import { Batch } from '../world/batch'
import { mats } from '../world/materials'
import { backdrop, DISPLAY, drawEmblem, INK, label, plane, screenMaterial, sign, wrap } from '../world/screens'
import { seatingGroup } from './Lobby'

/** Admissions, financial support, partnerships and the NIIT Unified terminal. */
export function Admissions() {
  const open = useCampus((s) => s.open)
  const room = useMemo(buildRoom, [])
  const desk = useMemo(admissionsDesk, [])
  const kiosk = useMemo(scholarshipKiosk, [])
  const partners = useMemo(partnerWall, [])
  const journey = useMemo(journeyWall, [])
  return (
    <group>
      <primitive object={room} />
      <Clickable position={[25, 0, -6.2]} onSelect={() => open({ kind: 'page', page: 'admissions' })}>
        <primitive object={desk} />
      </Clickable>
      <Clickable position={[31, 0, -13.6]} rotation={[0, -0.9, 0]} onSelect={() => open({ kind: 'page', page: 'scholarships' })}>
        <primitive object={kiosk} />
      </Clickable>
      <Clickable position={[33.8, 2.5, -7]} rotation={[0, -Math.PI / 2, 0]} onSelect={() => open({ kind: 'page', page: 'partnerships' })}>
        <primitive object={partners} />
      </Clickable>
      <Clickable position={[18, 2.5, -19.8]} onSelect={() => open({ kind: 'page', page: 'student-portal', anchor: 'journey' })}>
        <primitive object={journey} />
      </Clickable>
      <UnifiedTerminal />
    </group>
  )
}

function buildRoom() {
  const b = new Batch()
  seatingGroup(b, 30, -17)
  for (let x = 12.6; x < 33.8; x += 0.3) if (Math.abs(x - 23) > 1.7) b.box('walnut', [0.12, 4.6, 0.08], [x, 0.2, -19.82], { shadow: false })
  for (const x of [23.2, 26.8]) {
    b.cylinder('bronze', [0.006, 0.006, 2.1], [x, 3.2, -6], { shadow: false }, 6)
    b.add('bronze', new THREE.CylinderGeometry(0.08, 0.3, 0.26, 40, 1, true), [x, 3.1, -6], { shadow: false })
    b.add('lightWarm', new THREE.SphereGeometry(0.08, 20, 14), [x, 3.02, -6], { shadow: false })
  }
  return b.build()
}

function admissionsDesk() {
  const b = new Batch()
  b.box('wood', [5.4, 0.98, 0.14], [0, 0.06, -0.62])
  b.box('graphite', [5.2, 0.06, 0.1], [0, 0, -0.6])
  b.soft('white', [5.6, 0.06, 1.05], [0, 1.04, -0.2], 0.015)
  for (const x of [-2.6, 2.6]) b.box('wood', [0.14, 1.04, 0.9], [x, 0, -0.2])
  b.box('glowGold', [5.2, 0.014, 0.014], [0, 0.07, -0.7], { shadow: false })
  for (const x of [-1.3, 1.3]) b.soft('black', [0.56, 0.35, 0.025], [x, 1.24, 0.02], 0.008).cylinder('steel', [0.02, 0.1, 0.16], [x, 1.1, 0.02])
  for (const x of [-1.95, 1.95]) {
    b.soft('fabric', [0.56, 0.12, 0.54], [x, 0.42, -1.75], 0.05).soft('fabric', [0.54, 0.46, 0.09], [x, 0.56, -2], 0.04)
    for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) b.cylinder('walnut', [0.018, 0.013, 0.42], [x + dx, 0, -1.75 + dz])
    b.ground(1, 1, [x, 0, -1.75])
  }
  b.ground(7, 2.4, [0, 0, -0.2])
  b.cylinder('clay', [0.09, 0.06, 0.2], [2.2, 1.1, -0.3])
  b.soft('navy', [0.24, 0.06, 0.32], [0, 1.1, -0.3], 0.005)
  const group = b.build()
  const title = sign('Admissions', 0.5, { weight: 600 })
  title.position.set(0, 0.6, -0.705)
  title.rotation.y = Math.PI
  group.add(title)
  return group
}

function kioskBody() {
  return new Batch()
    .soft('graphite', [0.9, 0.06, 0.6], [0, 0, 0], 0.02)
    .soft('walnut', [0.66, 1, 0.1], [0, 0.05, -0.04], 0.02)
    .soft('black', [1.06, 1.44, 0.07], [0, 0.86, 0], 0.03, { rotate: [-0.14, 0, 0] })
    .ground(1.7, 1.3, [0, 0, 0])
    .build()
}

function scholarshipKiosk() {
  const group = kioskBody()
  const display = plane(0.98, 1.36, screenMaterial(588, 816, (ctx, w, h) => {
    backdrop(ctx, w, h, '#5c3420', '#1a1220')
    ctx.font = `500 62px ${DISPLAY}`
    ctx.fillStyle = INK.text
    wrap(ctx, 'Scholarships and support', 46, 120, w - 92, 70)
    ;['Merit scholarships', 'Help for financial need', 'Community awards', 'Monthly payment plans'].forEach((t, i) => {
      ctx.fillStyle = INK.gold
      ctx.fillRect(46, 344 + i * 92, 8, 34)
      label(ctx, t, 76, 372 + i * 92, 35)
    })
    label(ctx, 'Select to read more', 46, 762, 28, { color: INK.gold })
  }))
  display.position.set(0, 1.585, 0.038)
  display.rotation.x = -0.14
  group.add(display)
  return group
}

function partnerWall() {
  const group = new THREE.Group()
  group.add(new Batch().soft('black', [7, 2.9, 0.09], [0, -1.45, 0], 0.03).build())
  const display = plane(6.86, 2.76, screenMaterial(1372, 552, (ctx, w, h) => {
    backdrop(ctx, w, h)
    label(ctx, 'Working with others', 56, 94, 58, { font: DISPLAY })
    const groups = [['Technology', 'AI, cloud and productivity tools for students'], ['Employers', 'Internships, client projects and career fairs'], ['Universities', 'Accredited online degrees and certificates'], ['Innovation hubs', 'Incubators, hackathons and joint projects']]
    groups.forEach(([name, text], i) => {
      const x = 56 + i * 322
      ctx.fillStyle = i % 2 ? INK.teal : INK.gold
      ctx.beginPath(); ctx.arc(x + 26, 190, 26, 0, 7); ctx.fill()
      if (i < 3) { ctx.fillStyle = INK.line; ctx.fillRect(x + 64, 188, 246, 4) }
      label(ctx, name, x, 290, 37, { weight: 600 })
      ctx.font = '400 28px "Inter Variable", sans-serif'
      ctx.fillStyle = INK.soft
      wrap(ctx, text, x, 342, 272, 39)
    })
  }))
  display.position.z = 0.05
  group.add(display)
  return group
}

const STEPS = ['Discover NIIT', 'Explore programs', 'Understand the model', 'Apply', 'Become a student', 'Open NIIT Unified', 'Log in', 'Reach your courses', 'Take part']

function journeyWall() {
  const group = new THREE.Group()
  group.add(new Batch().soft('black', [8.2, 2.7, 0.09], [0, -1.35, 0], 0.03).build())
  const display = plane(8.06, 2.56, screenMaterial(1612, 512, (ctx, w, h, t) => {
    backdrop(ctx, w, h)
    label(ctx, 'From visitor to student', 60, 88, 54, { font: DISPLAY })
    const x = (i: number) => 112 + i * 173.5
    const y = 250
    const at = Math.floor(t / 1.2) % 11
    ctx.fillStyle = INK.gold
    ctx.fillRect(x(0), y - 3, x(4) - x(0), 6)
    ctx.fillStyle = INK.teal
    ctx.fillRect(x(4), y - 3, x(8) - x(4), 6)
    STEPS.forEach((s, i) => {
      const color = i < 5 ? INK.gold : INK.teal
      ctx.fillStyle = i <= at ? color : '#1b2f63'
      ctx.strokeStyle = color
      ctx.lineWidth = 5
      ctx.beginPath(); ctx.arc(x(i), y, 34, 0, 7); ctx.fill(); ctx.stroke()
      label(ctx, String(i + 1), x(i), y + 12, 33, { align: 'center', weight: 700, color: i <= at ? '#0a1020' : INK.text })
      ctx.font = '500 25px "Inter Variable", sans-serif'
      ctx.fillStyle = INK.text
      ctx.textAlign = 'center'
      wrap(ctx, s, x(i), y + 78, 150, 31)
      ctx.textAlign = 'left'
    })
    label(ctx, 'Open to everyone, on this website', 60, 462, 27, { color: INK.gold })
    label(ctx, 'For enrolled students, on niitunified.space', x(5) - 34, 462, 27, { color: INK.teal })
  }, { zone: 'admissions' }))
  display.position.z = 0.05
  group.add(display)
  return group
}

/* ---- NIIT Unified ---- */

/** A portal-shaped terminal that introduces, and links to, the real platform. */
function UnifiedTerminal() {
  const open = useCampus((s) => s.open)
  const rings = useRef<THREE.Group>(null!)
  const object = useMemo(() => {
    const b = new Batch()
    b.soft('white', [5.2, 0.18, 2.4], [0, 0, 0.9], 0.04)
    b.box('glowTeal', [5.22, 0.014, 2.42], [0, 0.06, 0.9], { shadow: false })
    b.ground(6.4, 3.8, [0, 0, 1])
    b.add('graphite', new THREE.TorusGeometry(1.86, 0.13, 20, 96), [0, 2.2, 0.28])
    b.add('glowTeal', new THREE.TorusGeometry(1.73, 0.016, 10, 96), [0, 2.2, 0.36], { shadow: false })
    b.soft('graphite', [2.4, 0.4, 0.5], [0, 0.16, 0.28], 0.08)
    const group = b.build()
    const display = new THREE.Mesh(new THREE.CircleGeometry(1.75, 96), screenMaterial(1050, 1050, (ctx, w, h, t) => {
      backdrop(ctx, w, h, '#123a72', '#06142b')
      ctx.save()
      ctx.translate(w / 2, h / 2)
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.12 + i / 3) % 1
        ctx.strokeStyle = `rgba(60,196,199,${(1 - p) * 0.34})`
        ctx.lineWidth = 5
        ctx.beginPath(); ctx.arc(0, 0, 300 + p * 220, 0, 7); ctx.stroke()
      }
      ctx.restore()
      const eh = 150
      drawEmblem(ctx, w / 2 - eh * 0.53, 150, eh)
      ctx.textAlign = 'center'
      label(ctx, 'NIIT Unified', w / 2, 450, 92, { align: 'center', weight: 700 })
      label(ctx, 'Your digital learning campus', w / 2, 524, 45, { align: 'center', color: INK.gold, font: DISPLAY })
      const items = ['Courses', 'Resources', 'Facilitators', 'Progress', 'Activities', 'Services']
      items.forEach((s, i) => label(ctx, s, w / 2 + ((i % 3) - 1) * 260, 640 + Math.floor(i / 3) * 70, 36, { align: 'center', color: INK.soft }))
      ctx.fillStyle = INK.gold
      ctx.beginPath(); ctx.roundRect(w / 2 - 190, 790, 380, 84, 42); ctx.fill()
      label(ctx, 'Open the portal', w / 2, 845, 38, { align: 'center', color: '#0a1020', weight: 650 })
    }, { zone: 'admissions' }))
    display.position.set(0, 2.2, 0.3)
    group.add(display)
    const title = sign('Student Portal', 0.36, { color: '#0b1f4d', weight: 600 })
    title.position.set(0, 4.55, 0.1)
    group.add(title)
    return group
  }, [])
  useFrame(({ clock }) => {
    if (!useCampus.getState().reducedMotion) rings.current.rotation.z = clock.elapsedTime * 0.15
  })
  return (
    <Clickable position={[12.18, 0, -13.9]} rotation={[0, Math.PI / 2, 0]} onSelect={() => open({ kind: 'unified' })}>
      <primitive object={object} />
      <group ref={rings} position={[0, 2.2, 0.42]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} rotation={[0, 0, (i / 6) * Math.PI * 2]} material={mats.gold}>
            <torusGeometry args={[1.98, 0.02, 8, 24, 0.5]} />
          </mesh>
        ))}
      </group>
    </Clickable>
  )
}
