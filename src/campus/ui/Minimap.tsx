import { useEffect, useRef } from 'react'
import { SECTION_INFO } from '../content'
import { live, useCampus } from '../store'
import { DOORS, ROOMS, type ZoneId } from '../world/layout'
import { nav } from '../world/navigator'
import type { SectionId } from '../world/tour'

const PLACES: Record<ZoneId, [target: SectionId, label: string]> = {
  exterior: ['exterior', 'Outside'],
  lobby: ['reception', 'Lobby'],
  robotics: ['robotics', 'Robotics'],
  ai: ['ai', 'AI'],
  pathways: ['pathways', 'Pathways'],
  classroom: ['classroom', 'Class'],
  admissions: ['admissions', 'Admissions'],
}

/** Floor plan with the visitor's position. Rooms are buttons. */
export function Minimap() {
  const marker = useRef<SVGGElement>(null!)
  const zone = useCampus((s) => s.zone)
  useEffect(() => {
    let frame = 0
    const tick = () => {
      frame = requestAnimationFrame(tick)
      marker.current.setAttribute('transform', `translate(${live.x.toFixed(2)} ${Math.min(live.z, 8).toFixed(2)}) rotate(${((-live.yaw * 180) / Math.PI).toFixed(1)})`)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])
  const room = (id: ZoneId, x: number, z: number, w: number, h: number) => {
    const [target, label] = PLACES[id]
    return (
      <g
        key={id}
        role="button"
        tabIndex={0}
        aria-label={`Go to ${SECTION_INFO[target].nav}`}
        aria-current={zone === id ? 'location' : undefined}
        onClick={() => nav.goTo(target)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          nav.goTo(target)
        }}
      >
        <rect x={x} y={z} width={w} height={h} />
        <text x={x + w / 2} y={z + h / 2 + 1.4}>{label}</text>
      </g>
    )
  }
  return (
    <svg className="minimap" viewBox="-35 -41 70 53" role="group" aria-label="Campus map">
      {ROOMS.map((r) => room(r.id, r.x[0], r.z[0], r.x[1] - r.x[0], r.z[1] - r.z[0]))}
      {room('exterior', -34, 1.4, 68, 9.6)}
      {DOORS.map((d) => {
        const [x, z] = d.along === 'x' ? [d.width / 2, 0] : [0, d.width / 2]
        return <line key={`${d.x},${d.z}`} x1={d.x - x} x2={d.x + x} y1={d.z - z} y2={d.z + z} />
      })}
      <g ref={marker} className="you"><path d="M0 -3.6 2.5 2.6 0 1.2 -2.5 2.6Z" /></g>
    </svg>
  )
}
