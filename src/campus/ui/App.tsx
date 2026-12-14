import { Canvas } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { Campus } from '../scene/Campus'
import { useCampus } from '../store'
import { nav } from '../world/navigator'
import { TOUR_LENGTH } from '../world/tour'
import { useControls } from './controls'
import { Companion } from './Companion'
import { Controls, Header, Section } from './Chrome'
import { Hotspots } from './Hotspots'
import { Panel } from './Panel'

export function App({ onReady, onFail }: { onReady: () => void; onFail: () => void }) {
  const track = useRef<HTMLDivElement>(null!)
  const stage = useRef<HTMLDivElement>(null!)
  const mode = useCampus((s) => s.mode)
  const covered = useCampus((s) => s.panel !== null) && matchMedia('(max-width: 800px)').matches
  const cutting = useCampus((s) => s.cutting)
  useEffect(() => nav.start(track.current), [])
  useControls(stage)
  return (
    <>
      <a className="skip-link" href="#campus-section">Skip to this area's information</a>
      <div ref={track} className="campus-track" style={{ height: `${(TOUR_LENGTH * 0.9 + 1) * 100}vh` }} />
      <div ref={stage} className="campus-stage" data-mode={mode}>
        <Canvas
          aria-label="Three-dimensional view of the NIIT campus. Everything in it is also available from the buttons and menus on this page."
          role="img"
          shadows={{ type: THREE.PCFShadowMap }}
          frameloop={covered ? 'never' : 'always'}
          camera={{ fov: 54, near: 0.12, far: 620 }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
          onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onFail, { once: true })}
        >
          <Campus onReady={onReady} />
        </Canvas>
      </div>
      <div className="campus-fade" data-on={cutting || undefined} />
      <Header />
      <Hotspots />
      <div className="campus-dock">
        <Companion />
        <Section />
      </div>
      <Controls />
      <Panel />
    </>
  )
}
