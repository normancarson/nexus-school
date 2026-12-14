import { PerformanceMonitor } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { lazy, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useCampus } from '../store'
import { VISIBLE_FROM, type ZoneId } from '../world/layout'
import { nav } from '../world/navigator'
import { refreshScreens } from '../world/screens'
import { placeHotspots } from '../ui/Hotspots'
import { Admissions } from './Admissions'
import { AiLab } from './AiLab'
import { Classroom } from './Classroom'
import { Landscape } from './Landscape'
import { Lighting } from './Lighting'
import { EntranceDoors, Lobby } from './Lobby'
import { Pathways } from './Pathways'
import { RoboticsLab } from './RoboticsLab'
import { Shell } from './Shell'
import { StudentRobot } from '../student/Student'

const Effects = lazy(() => import('./Effects'))

const DPR = { low: 1.1, medium: 1.5, high: 1.75 }

export function Campus({ onReady }: { onReady: () => void }) {
  const quality = useCampus((s) => s.quality)
  return (
    <>
      <color attach="background" args={['#e9c7a0']} />
      <Lighting />
      <Shell />
      <Zone id="exterior"><Landscape /></Zone>
      <Zone id="lobby"><Lobby /></Zone>
      <EntranceDoors onSelect={() => nav.goTo('reception')} />
      <Zone id="robotics"><RoboticsLab /></Zone>
      <Zone id="ai"><AiLab /></Zone>
      <Zone id="pathways"><Pathways /></Zone>
      <Zone id="classroom"><Classroom onSit={() => nav.sit()} /></Zone>
      <Zone id="admissions"><Admissions /></Zone>
      <StudentRobot />
      <Floor />
      <View />
      {quality === 'high' && <Suspense fallback={null}><Effects /></Suspense>}
      <Adapt />
      <Ready onReady={onReady} />
    </>
  )
}

/** Renders its contents only while the visitor's room has a view of them. */
function Zone({ id, children }: { id: ZoneId; children: ReactNode }) {
  const visible = useCampus((s) => !s.ready || VISIBLE_FROM[s.zone].includes(id))
  return <group visible={visible}>{children}</group>
}

/** Invisible floor that turns a click into a walk. */
function Floor() {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      onClick={(e) => {
        if (e.delta <= 6) nav.walkTo(e.point.x, e.point.z)
      }}
    >
      <planeGeometry args={[160, 160]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  )
}

function View() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const shift = useRef(0)
  const lastScreen = useRef(0)
  const visible = useMemo(() => Object.fromEntries(Object.entries(VISIBLE_FROM).map(([k, v]) => [k, new Set(v)])) as Record<ZoneId, Set<ZoneId>>, [])
  useEffect(() => {
    camera.rotation.order = 'YXZ'
    const aspect = size.width / size.height
    const wide = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / aspect))
    camera.fov = THREE.MathUtils.clamp(Math.max(54, wide), 54, 74)
    camera.updateProjectionMatrix()
  }, [camera, size])
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1)
    const p = nav.update(clock.elapsedTime, dt)
    camera.position.set(p.x, p.y, p.z)
    camera.rotation.set(p.pitch, p.yaw, 0)
    // Keep the subject in the visible part of the view while a side panel is open
    const { panel, reducedMotion, zone } = useCampus.getState()
    const goal = panel && size.width > 1000 ? Math.min(720, size.width * 0.5) / 2 : 0
    // On a phone held upright the cards cover the lower part, so the view moves up
    const up = size.width <= 800 && size.height > size.width ? size.height * 0.15 : 0
    if (Math.abs(goal - shift.current) > 0.5 || shift.current || up) {
      shift.current = reducedMotion ? goal : THREE.MathUtils.damp(shift.current, goal, 5, dt)
      if (!goal && shift.current < 0.5) shift.current = 0
      if (shift.current || up) camera.setViewOffset(size.width, size.height, shift.current, up, size.width, size.height)
      else camera.clearViewOffset()
    }
    camera.updateMatrixWorld()
    placeHotspots(camera, size)
    if (!reducedMotion && clock.elapsedTime - lastScreen.current > 0.03) {
      lastScreen.current = clock.elapsedTime
      refreshScreens(clock.elapsedTime, visible[zone])
    }
  }, -1)
  return null
}

/** Lowers resolution first, then quality, when the frame rate drops. */
function Adapt() {
  const setDpr = useThree((s) => s.setDpr)
  const quality = useCampus((s) => s.quality)
  const ready = useCampus((s) => s.ready)
  useEffect(() => setDpr(Math.min(devicePixelRatio, DPR[quality])), [quality, setDpr])
  const pinned = useCampus((s) => s.pinned)
  if (!ready || pinned) return null
  return (
    <PerformanceMonitor
      key={quality}
      ms={300}
      iterations={8}
      bounds={() => [32, 56]}
      flipflops={4}
      onDecline={() => {
        const { quality, set } = useCampus.getState()
        if (quality === 'high') set({ quality: 'medium' })
        else if (quality === 'medium') set({ quality: 'low' })
        else setDpr(0.8)
      }}
    />
  )
}

/** Compiles every shader up front, then reports that the first frame is on screen. */
function Ready({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  const frames = useRef(0)
  const compiled = useRef(false)
  useEffect(() => {
    void gl.compileAsync(scene, camera).catch(() => {}).then(() => (compiled.current = true))
  }, [gl, scene, camera])
  useFrame(() => {
    if (compiled.current && ++frames.current === 3) onReady()
  })
  return null
}

