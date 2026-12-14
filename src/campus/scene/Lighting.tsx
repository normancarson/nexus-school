import { Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { live, useCampus } from '../store'
import type { Vec3, ZoneId } from '../world/layout'

/** Late-afternoon sun from the front left of the building. */
export const SUN = new THREE.Vector3(-34, 25, 52)

interface Rig { key: Vec3; fill: Vec3; strength: number; color: string; env: number; sky: number }

/** Two movable lights serve whichever room the visitor is in, keeping the light count constant. */
const RIGS: Record<ZoneId, Rig> = {
  exterior: { key: [0, 5.5, 5.5], fill: [-5, 6.5, -9], strength: 90, color: '#ffd9a6', env: 0.62, sky: 0.75 },
  lobby: { key: [0, 6.6, -9.5], fill: [4, 5, -16], strength: 80, color: '#ffe2bd', env: 0.5, sky: 0.62 },
  robotics: { key: [-25, 3.9, -5.4], fill: [-19, 3.9, -14.5], strength: 58, color: '#eaf2ff', env: 0.5, sky: 0.6 },
  ai: { key: [-24, 3.8, -27], fill: [-24, 3.7, -35], strength: 34, color: '#d6e8ff', env: 0.36, sky: 0.4 },
  pathways: { key: [-4, 3.8, -28], fill: [5, 3.8, -36], strength: 56, color: '#ffe6c4', env: 0.5, sky: 0.58 },
  classroom: { key: [19, 3.8, -27], fill: [26, 3.8, -34], strength: 56, color: '#fff0da', env: 0.52, sky: 0.62 },
  admissions: { key: [23, 3.8, -8], fill: [18, 3.8, -14.5], strength: 56, color: '#ffe6c4', env: 0.5, sky: 0.6 },
}

export function Lighting() {
  const quality = useCampus((s) => s.quality)
  const zone = useCampus((s) => s.zone)
  const { gl, scene } = useThree()
  const key = useRef<THREE.PointLight>(null!)
  const fill = useRef<THREE.PointLight>(null!)
  const hemi = useRef<THREE.HemisphereLight>(null!)
  const target = useRef(new THREE.Color())

  // The sun does not move, so its shadow map is only redrawn when the scene changes.
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    const late = setTimeout(() => (gl.shadowMap.needsUpdate = true), 500)
    return () => clearTimeout(late)
  }, [gl, quality, zone])

  useFrame((_, dt) => {
    const rig = RIGS[useCampus.getState().zone]
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 3)
    // While walking up to the doors, light from the lobby takes over gradually
    key.current.position.lerp(vec.set(...rig.key), k)
    fill.current.position.lerp(vec.set(...rig.fill), k)
    key.current.color.lerp(target.current.set(rig.color), k)
    fill.current.color.copy(key.current.color)
    key.current.intensity += (rig.strength - key.current.intensity) * k
    fill.current.intensity = key.current.intensity * 0.8
    hemi.current.intensity += (rig.sky - hemi.current.intensity) * k
    const arriving = live.z > 0 ? Math.max(0, 1 - live.z / 10) * 0.12 : 0
    scene.environmentIntensity += (rig.env - arriving - scene.environmentIntensity) * k
  })

  const size = quality === 'high' ? 4096 : 2048
  return (
    <>
      <hemisphereLight ref={hemi} args={['#cfdcf2', '#8a6b4c', 0.7]} />
      <directionalLight
        key={size}
        position={SUN}
        color="#ffc98c"
        intensity={4.1}
        castShadow={quality !== 'low'}
        shadow-mapSize={[size, size]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.06}
        shadow-camera-left={-56}
        shadow-camera-right={56}
        shadow-camera-top={48}
        shadow-camera-bottom={-44}
        shadow-camera-near={5}
        shadow-camera-far={150}
      />
      <pointLight ref={key} position={RIGS.exterior.key} intensity={0} distance={26} decay={1.7} />
      <pointLight ref={fill} position={RIGS.exterior.fill} intensity={0} distance={24} decay={1.7} />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#48597c']} />
        <Lightformer form="rect" intensity={5} color="#ffbd7a" position={[-6, 2.4, 9]} scale={[10, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.1} color="#e2a06a" position={[0, 0.4, 10]} scale={[24, 2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.3} color="#bcd0f0" position={[0, 9, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[16, 16, 1]} />
        {[-5, -2.5, 0, 2.5, 5].map((x) => (
          <Lightformer key={x} form="rect" intensity={4} color="#fff0d8" position={[x, 6, -1]} rotation={[Math.PI / 2, 0, 0]} scale={[0.35, 9, 1]} />
        ))}
        <Lightformer form="rect" intensity={0.5} color="#6d5440" position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[20, 20, 1]} />
      </Environment>
    </>
  )
}

const vec = new THREE.Vector3()
