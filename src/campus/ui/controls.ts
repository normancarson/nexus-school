import { useEffect, type RefObject } from 'react'
import { useCampus } from '../store'
import { nav } from '../world/navigator'

const KEYS: Record<string, ['forward' | 'strafe' | 'turn', number]> = {
  KeyW: ['forward', 1], ArrowUp: ['forward', 1], KeyS: ['forward', -1], ArrowDown: ['forward', -1],
  KeyA: ['strafe', -1], KeyD: ['strafe', 1], KeyQ: ['turn', -1], KeyE: ['turn', 1], ArrowLeft: ['turn', -1], ArrowRight: ['turn', 1],
}

/** Pointer, wheel and keyboard input for looking around and walking. */
export function useControls(stage: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = stage.current
    let drag: { id: number; x: number; y: number } | null = null
    const down = (e: PointerEvent) => {
      if (e.isPrimary && e.button === 0) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    const move = (e: PointerEvent) => {
      if (drag?.id !== e.pointerId) return
      const speed = (e.pointerType === 'touch' ? 3.4 : 2.4) / Math.max(600, innerHeight)
      nav.look((e.clientX - drag.x) * speed, (e.clientY - drag.y) * speed)
      drag.x = e.clientX
      drag.y = e.clientY
    }
    const up = () => void (drag = null)

    const key = (e: KeyboardEvent) => {
      const action = KEYS[e.code]
      if (!action || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.type === 'keyup') return nav.hold(action[0], 0)
      const { mode, seated, panel } = useCampus.getState()
      if (panel || (mode === 'guided' && !seated)) return
      // While seated in the tour, up and down keep scrolling the page
      if (mode === 'guided' && action[0] !== 'turn') return
      e.preventDefault()
      nav.hold(...action)
    }
    let idle = 0
    const wheel = (e: WheelEvent) => {
      const { mode, seated, panel } = useCampus.getState()
      if (mode !== 'free' || seated || panel) return
      nav.hold('forward', e.deltaY > 0 ? 0.9 : -0.9)
      clearTimeout(idle)
      idle = window.setTimeout(() => nav.hold('forward', 0), 140)
    }
    el.addEventListener('pointerdown', down)
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    addEventListener('keydown', key)
    addEventListener('keyup', key)
    addEventListener('blur', nav.release)
    el.addEventListener('wheel', wheel, { passive: true })
    return () => {
      clearTimeout(idle)
      el.removeEventListener('pointerdown', down)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      removeEventListener('keydown', key)
      removeEventListener('keyup', key)
      removeEventListener('blur', nav.release)
      el.removeEventListener('wheel', wheel)
    }
  }, [stage])
}
