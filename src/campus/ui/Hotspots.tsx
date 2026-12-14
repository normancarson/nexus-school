import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { HOTSPOTS } from '../content'
import { live, useCampus } from '../store'
import { wallAlong } from '../world/layout'

const nodes = new Map<number, HTMLButtonElement>()
const point = new THREE.Vector3()
interface Candidate { i: number; el: HTMLButtonElement; x: number; y: number; far: number }

/**
 * Real buttons positioned over the objects they belong to, so every 3D
 * interaction also works with a keyboard and a screen reader.
 */
export function Hotspots() {
  const zone = useCampus((s) => s.zone)
  const hidden = useCampus((s) => s.seated || s.travelling || s.escorted || !s.ready)
  return (
    <div className="hotspots" hidden={hidden}>
      {HOTSPOTS.map((spot, i) => spot.zone === zone && <Spot key={i} index={i} />)}
    </div>
  )
}

function Spot({ index }: { index: number }) {
  const ref = useRef<HTMLButtonElement>(null!)
  const { label, run, quiet } = HOTSPOTS[index]
  useEffect(() => {
    nodes.set(index, ref.current)
    return () => void nodes.delete(index)
  }, [index])
  return (
    <button ref={ref} type="button" className={quiet ? 'hotspot quiet' : 'hotspot'} data-off="" onClick={run}>
      <span className="pin" aria-hidden="true" />
      <span className="tag">{label}</span>
    </button>
  )
}

const widths = new WeakMap<Element, number>()

export function placeHotspots(camera: THREE.Camera, size: { width: number; height: number }) {
  const shown: Candidate[] = []
  for (const [i, el] of nodes) {
    const { at } = HOTSPOTS[i]
    const far = Math.hypot(at[0] - live.x, at[2] - live.z)
    point.set(...at).project(camera)
    const x = (point.x * 0.5 + 0.5) * size.width
    const y = (0.5 - point.y * 0.5) * size.height
    const inView = point.z < 1 && x > 24 && x < size.width - 24 && y > 84 && y < size.height - 70
    const clear = inView && far > 1.2 && far < 34 && wallAlong(live.x, live.z, at[0], at[2], true) > 0.93
    if (clear) shown.push({ i, el, x, y, far })
    else el.dataset.off = ''
  }
  // Nearest first; a label that would cover another one is left out
  shown.sort((a, b) => a.far - b.far)
  const placed: Candidate[] = []
  for (const c of shown) {
    let w = widths.get(c.el)
    if (!w) widths.set(c.el, (w = c.el.offsetWidth || 140))
    const half = w / 2 + 6
    const x = THREE.MathUtils.clamp(c.x, half, size.width - half)
    if (placed.some((p) => Math.abs(p.x - x) < half + (widths.get(p.el) ?? 100) / 2 && Math.abs(p.y - c.y) < 44)) {
      c.el.dataset.off = ''
      continue
    }
    placed.push({ ...c, x })
    delete c.el.dataset.off
    c.el.style.transform = `translate(${x.toFixed(1)}px, ${c.y.toFixed(1)}px) translate(-50%, -50%)`
  }
}
