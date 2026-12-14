import { useFrame } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { getPosts, type InstagramPost } from '../../services/instagram'
import { CampusAssistant, Clickable, ReceptionRobot } from '../robots/Robots'
import { live, useCampus } from '../store'
import { Batch, type Placement } from '../world/batch'
import { mats } from '../world/materials'
import { backdrop, DISPLAY, drawEmblem, INK, label, plane, screenMaterial, sign, wrap } from '../world/screens'
import { seeded } from '../world/textures'
import { foliage } from './Landscape'
import { letters } from './Shell'

export function Lobby() {
  const room = useMemo(buildLobby, [])
  const open = useCampus((s) => s.open)
  const info = useMemo(infoWall, [])
  return (
    <group>
      <primitive object={room} />
      <Clickable position={[-7.4, 2.75, -19.78]} onSelect={() => open({ kind: 'page', page: 'about' })}>
        <primitive object={info} />
      </Clickable>
      <ReceptionRobot position={[-0.2, 0, -12.3]} rotation={[0, 0.12, 0]} />
      <CampusAssistant />
      <Gallery />
    </group>
  )
}

export function seatingGroup(b: Batch, x: number, z: number) {
  b.ground(4.4, 4, [x, 0, z])
  b.soft('navy', [3.3, 0.015, 2.9], [x, 0.004, z], 0.005, { shadow: false })
  for (const side of [-1, 1]) {
    const sz = z + side * 1.15
    b.soft('fabricBlue', [2.3, 0.24, 0.8], [x, 0.2, sz], 0.09)
    b.soft('fabricBlue', [2.3, 0.46, 0.2], [x, 0.36, sz + side * 0.34], 0.08)
    for (const s of [-1, 1]) {
      b.soft('fabricBlue', [0.17, 0.4, 0.82], [x + s * 1.12, 0.2, sz], 0.07)
      b.soft('fabric', [0.4, 0.3, 0.12], [x + s * 0.72, 0.46, sz + side * 0.17], 0.055, { rotate: [side * 0.22, 0, 0] })
      for (const d of [-1, 1]) b.cylinder('bronze', [0.018, 0.014, 0.2], [x + s * 1, 0, sz + d * 0.3])
    }
  }
  b.cylinder('walnut', [0.52, 0.52, 0.045], [x, 0.38, z], {}, 40)
  b.cylinder('bronze', [0.05, 0.26, 0.38], [x, 0, z])
  b.soft('white', [0.24, 0.02, 0.31], [x - 0.12, 0.425, z + 0.06], 0.004, { rotate: [0, 0.4, 0] })
  b.cylinder('clay', [0.055, 0.04, 0.11], [x + 0.2, 0.425, z - 0.12])
}

function buildLobby() {
  const b = new Batch()
  // Feature wall behind reception: imigongo relief framed in walnut
  b.box('imigongo', [9.4, 6.4, 0.12], [0, 0.6, -19.78])
  b.box('walnut', [9.8, 0.2, 0.3], [0, 0.42, -19.72])
  b.box('walnut', [9.8, 0.2, 0.3], [0, 7, -19.72])
  for (const x of [-4.8, 4.8]) b.box('walnut', [0.2, 6.6, 0.3], [x, 0.5, -19.72])
  b.box('walnut', [5.4, 2.7, 0.16], [0, 2.5, -19.6])
  b.box('lightWarm', [5, 0.03, 0.03], [0, 2.44, -19.5], { shadow: false })
  b.box('lightWarm', [5, 0.03, 0.03], [0, 5.23, -19.5], { shadow: false })

  // Reception desk: curved timber front, stone top
  const arc = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 48, 1, true, -0.74, 1.48)
  const timber = mats.wood.userData.tile as number
  const front = arc(5, 0.92)
  const uv = front.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 7.4) / timber, (uv.getY(i) * 0.92) / timber)
  b.add('wood', front, [0, 0.58, -18.6])
  const top = new THREE.RingGeometry(4.35, 5.1, 48, 1, Math.PI * 1.5 - 0.76, 1.52).rotateX(-Math.PI / 2)
  b.add('white', top.clone(), [0, 1.085, -18.6])
  b.add('white', arc(5.1, 0.05), [0, 1.06, -18.6])
  b.add('graphite', arc(4.94, 0.12), [0, 0.06, -18.6])
  b.add('glowGold', arc(4.97, 0.015), [0, 0.125, -18.6], { shadow: false })
  b.ground(8, 3.2, [0, 0, -14.4])
  for (const [x, turn] of [[-1.7, 0.36], [1.7, -0.36]] as const) {
    b.soft('black', [0.6, 0.36, 0.025], [x, 1.22, -14.25], 0.01, { rotate: [0.08, turn + Math.PI, 0] })
    b.cylinder('steel', [0.02, 0.09, 0.13], [x, 1.1, -14.25])
  }
  b.cylinder('clay', [0.1, 0.07, 0.24], [0.15, 1.1, -13.95])

  seatingGroup(b, -8, -11.1)
  seatingGroup(b, 8, -11.1)

  // Wayfinding monolith by the entrance
  b.soft('walnut', [1.05, 2.3, 0.14], [3.5, 0, -2.5], 0.02, { rotate: [0, -0.35, 0] })
  b.ground(1.8, 0.9, [3.5, 0, -2.5])
  // Planters either side of the doors
  for (const x of [-6, 6.6]) {
    b.cylinder('concrete', [0.52, 0.4, 0.72], [x, 0, -1.7], {}, 36)
    b.cylinder('soil', [0.47, 0.47, 0.02], [x, 0.68, -1.7], { shadow: false })
    b.ground(1.7, 1.7, [x, 0, -1.7])
  }
  // Living walls flank the feature wall
  b.box('graphite', [2, 5.6, 0.14], [6.2, 0.8, -19.78])
  b.box('graphite', [1.2, 5.6, 0.14], [11.1, 0.8, -19.78])
  // Pendant lights
  const pendants: [number, number, number][] = [[-3, 5, -13.5], [0, 5.6, -14.2], [3, 5.1, -13.5], [-8, 4.6, -11.1], [8, 4.6, -11.1]]
  for (const [x, y, z] of pendants) {
    b.cylinder('bronze', [0.006, 0.006, 7.6 - y], [x, y, z], { shadow: false }, 6)
    b.add('bronze', new THREE.TorusGeometry(0.52, 0.028, 12, 64).rotateX(Math.PI / 2), [x, y, z], { shadow: false })
    b.add('lightWarm', new THREE.TorusGeometry(0.505, 0.016, 8, 64).rotateX(Math.PI / 2), [x, y - 0.018, z], { shadow: false })
    for (const a of [0, 2.1, 4.2]) b.add('bronze', new THREE.CylinderGeometry(0.004, 0.004, 0.72, 5).rotateZ(Math.PI / 4).translate(0.26, 0.26, 0).rotateY(a), [x, y, z], { shadow: false })
  }

  const group = b.build()
  const rand = seeded(91)
  const greens = ['#86a04c', '#5f7f3a', '#9db25a', '#4c6a34', '#b3bf6d', '#708f48']
  const cards: Placement[] = []
  for (const [cx, w] of [[6.2, 1.9], [11.1, 1.1]]) {
    for (let i = 0; i < w * 250; i++) {
      cards.push({ at: [cx + (rand() - 0.5) * w, 0.95 + rand() * 5.3, -19.62 + rand() * 0.22], rotate: [(rand() - 0.5) * 0.9 - 0.3, (rand() - 0.5) * 1.1, rand() * 6.3], scale: 0.24 + rand() * 0.34, color: greens[Math.floor(rand() * greens.length)] })
    }
  }
  for (const x of [-6, 6.6]) for (let i = 0; i < 60; i++) {
    const y = rand()
    const r = Math.sin(Math.min(1, y + 0.25) * Math.PI) * 0.52 + 0.08
    const a = rand() * 6.3
    cards.push({ at: [x + Math.cos(a) * r * rand(), 0.85 + y * 1.35, -1.7 + Math.sin(a) * r * rand()], rotate: [(rand() - 0.5) * 1.4, rand() * 6.3, rand() * 2], scale: 0.4 + rand() * 0.4, color: greens[Math.floor(rand() * greens.length)] })
  }
  group.add(foliage(cards, null))

  const name = letters(0.78, 0.09)
  name.position.set(0.75, 3.72, -19.5)
  const full = sign('Nexus Institute of Innovation & Technology', 0.3, { weight: 600 })
  full.position.set(0, 3.2, -19.5)
  const tag = sign('Innovate. Connect. Transform.', 0.21, { color: '#f6d78c', weight: 600 })
  tag.position.set(0, 2.86, -19.5)
  const crest = plane(1, 1.12, screenMaterial(400, 448, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    drawEmblem(ctx, 40, 44, 360 * 0.93)
  }, { transparent: true, brightness: 1 }))
  crest.position.set(-1.72, 4.12, -19.5)
  const guide = plane(0.92, 2.05, screenMaterial(460, 1025, wayfinding))
  guide.position.set(3.5 - Math.sin(0.35) * 0.075, 1.18, -2.5 + Math.cos(0.35) * 0.075)
  guide.rotation.y = -0.35
  group.add(name, full, tag, crest, guide)
  return group
}

function wayfinding(ctx: CanvasRenderingContext2D, w: number, h: number) {
  backdrop(ctx, w, h, '#16275a')
  const ew = drawEmblem(ctx, 40, 48, 76)
  label(ctx, 'Welcome', 40 + ew + 28, 104, 44, { font: DISPLAY })
  const rows: [string, string][] = [['←', 'Robotics and AI labs'], ['↑', 'Reception'], ['↗', 'Academic pathways'], ['↗', 'Classroom'], ['→', 'Admissions'], ['→', 'NIIT Unified']]
  rows.forEach(([arrow, text], i) => {
    const y = 236 + i * 118
    ctx.fillStyle = '#2b4480'
    ctx.fillRect(40, y + 34, w - 80, 2)
    label(ctx, arrow, 40, y, 44, { color: INK.gold })
    label(ctx, text, 106, y, 31)
  })
}

function infoWall() {
  const group = new THREE.Group()
  const frame = new Batch().soft('black', [4.5, 3.5, 0.09], [0, -1.75, 0], 0.03).build()
  const display = plane(4.36, 3.36, screenMaterial(1308, 1008, (ctx, w, h) => {
    backdrop(ctx, w, h)
    label(ctx, 'About NIIT', 70, 118, 34, { color: INK.gold })
    ctx.font = `500 66px ${DISPLAY}`
    ctx.fillStyle = INK.text
    wrap(ctx, 'A hybrid learning center for the future of study', 70, 206, w - 140, 76)
    ctx.font = '400 33px "Inter Variable", sans-serif'
    ctx.fillStyle = INK.soft
    wrap(ctx, 'You enroll with an accredited international university online. NIIT supports you here in Kigali with study space, mentors, AI training and project coaching.', 70, 392, w - 140, 48)
    const stats = [['7+', 'program pathways'], ['100%', 'hybrid support'], ['24/7', 'AI learning access'], ['2026', 'year established']]
    stats.forEach(([n, t], i) => {
      const x = 70 + i * ((w - 140) / 4)
      ctx.fillStyle = INK.gold
      ctx.fillRect(x, 640, 60, 4)
      label(ctx, n, x, 734, 76, { font: DISPLAY })
      label(ctx, t, x, 784, 27, { color: INK.soft })
    })
    label(ctx, 'Degrees are awarded by partner universities, not by NIIT.', 70, 918, 29, { color: INK.soft })
  }))
  display.position.z = 0.055
  group.add(frame, display)
  return group
}

/* ---- Live from NIIT ---- */

const FRAME = 1.3
const SLOTS: [z: number, y: number][] = [3.95, 2.45].flatMap((y) => [-10.3, -11.85, -13.4, -14.95, -16.5].map((z): [number, number] => [z, y]))

function Gallery() {
  const open = useCampus((s) => s.open)
  const [posts, setPosts] = useState<InstagramPost[]>([])
  useEffect(() => void getPosts().then(setPosts), [])
  const title = useMemo(() => sign('Live from NIIT', 0.42, { color: '#0b1f4d', weight: 600 }), [])
  const fallback = useMemo(() => {
    const group = new THREE.Group()
    group.add(new Batch().soft('black', [5.2, 2.6, 0.08], [0, -1.3, 0], 0.03).build())
    const display = plane(5.06, 2.46, screenMaterial(1265, 615, (ctx, w, h) => {
      backdrop(ctx, w, h, '#3a2350', '#101a3a')
      label(ctx, '@official_nexusiit', 70, 200, 84, { font: DISPLAY })
      ctx.font = '400 36px "Inter Variable", sans-serif'
      ctx.fillStyle = INK.soft
      wrap(ctx, 'Campus activity, events and student work, posted on Instagram.', 70, 280, w - 420, 52)
      label(ctx, 'Select to open the feed', 70, 500, 34, { color: INK.gold })
      ctx.strokeStyle = INK.gold
      ctx.lineWidth = 12
      ctx.beginPath(); ctx.roundRect(w - 300, 190, 210, 210, 58); ctx.stroke()
      ctx.beginPath(); ctx.arc(w - 195, 295, 52, 0, 7); ctx.stroke()
      ctx.fillStyle = INK.gold
      ctx.beginPath(); ctx.arc(w - 132, 235, 11, 0, 7); ctx.fill()
    }))
    display.position.z = 0.05
    group.add(display)
    return group
  }, [])
  return (
    <group position={[11.78, 0, 0]}>
      <primitive object={title} position={[0, 5.05, -13.4]} rotation={[0, -Math.PI / 2, 0]} />
      <Clickable onSelect={() => open({ kind: 'gallery' })}>
        {posts.length
          ? posts.slice(0, SLOTS.length).map((post, i) => <Frame key={post.id} post={post} slot={SLOTS[i]} />)
          : <primitive object={fallback} position={[0, 3.1, -13.4]} rotation={[0, -Math.PI / 2, 0]} />}
      </Clickable>
    </group>
  )
}

function Frame({ post, slot }: { post: InstagramPost; slot: [number, number] }) {
  const group = useMemo(() => {
    const g = new THREE.Group()
    g.add(new Batch().soft('walnut', [FRAME + 0.1, FRAME + 0.1, 0.06], [0, -(FRAME + 0.1) / 2, 0], 0.012).build())
    return g
  }, [])
  useEffect(() => {
    let cancelled = false
    new THREE.TextureLoader().loadAsync(post.image).then((texture) => {
      if (cancelled) return texture.dispose()
      texture.colorSpace = THREE.SRGBColorSpace
      // Crop to a centred square
      const { width, height } = texture.image as HTMLImageElement
      const side = Math.min(width, height)
      texture.repeat.set(side / width, side / height)
      texture.offset.set((1 - side / width) / 2, (1 - side / height) / 2)
      const picture = plane(FRAME, FRAME, new THREE.MeshBasicMaterial({ map: texture }))
      picture.position.z = 0.035
      group.add(picture)
    }, () => {}) // a missing preview leaves an empty frame; the gallery panel still lists the post
    return () => { cancelled = true }
  }, [group, post])
  return <primitive object={group} position={[0, slot[1], slot[0]]} rotation={[0, -Math.PI / 2, 0]} />
}

/* ---- Entrance doors ---- */

/** Glass doors that slide apart as the visitor approaches from either side. */
export function EntranceDoors({ onSelect }: { onSelect: () => void }) {
  const leaves = useMemo(() => [-1, 1].map((side) => {
    const b = new Batch()
    b.box('glass', [1.9, 3.06, 0.03], [0, 0.07, 0], { shadow: false })
    for (const x of [-0.96, 0.96]) b.box('bronze', [0.06, 3.2, 0.06], [x, 0, 0])
    b.box('bronze', [1.98, 0.08, 0.06], [0, 0, 0]).box('bronze', [1.98, 0.08, 0.06], [0, 3.12, 0])
    b.cylinder('gold', [0.018, 0.018, 1.3], [-side * 0.8, 0.6, 0.07]).cylinder('gold', [0.018, 0.018, 1.3], [-side * 0.8, 0.6, -0.07])
    const group = b.build()
    group.traverse((o) => (o.castShadow = false))
    // Invisible surface so the glass is easy to click
    group.add(new THREE.Mesh(new THREE.BoxGeometry(2, 3.2, 0.1).translate(0, 1.6, 0), new THREE.MeshBasicMaterial({ visible: false })))
    return group
  }), [])
  const open = useRef(false)
  useFrame(() => {
    const near = Math.abs(live.x) < 7 && live.z < 12.5 && live.z > -5.5
    if (near !== open.current) {
      open.current = near
      gsap.to(live, { doors: near ? 1 : 0, duration: 1.9, ease: 'power2.inOut', overwrite: true })
    }
    leaves[0].position.x = -0.99 - live.doors * 1.86
    leaves[1].position.x = 0.99 + live.doors * 1.86
  })
  return (
    <Clickable onSelect={onSelect} position={[0, 0, -0.08]}>
      <primitive object={leaves[0]} />
      <primitive object={leaves[1]} />
    </Clickable>
  )
}
