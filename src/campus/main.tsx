import { createRoot } from 'react-dom/client'
import './campus.css'
import { useCampus, live, type Quality } from './store'
import { useTalk } from './student/talk'
import { App } from './ui/App'
import { prepareMaterials } from './world/materials'
import { nav } from './world/navigator'
import { loadEmblem } from './world/screens'

const bar = document.querySelector<HTMLProgressElement>('#campus-progress')!
const text = document.querySelector<HTMLElement>('#campus-progress-text')!
const progress = (value: number, label: string) => {
  bar.value = value
  text.textContent = label
}

/** A starting guess; the frame rate corrects it once the campus is running. */
function guessQuality(): Quality {
  const asked = new URLSearchParams(location.search).get('quality')
  if (asked === 'high' || asked === 'medium' || asked === 'low') return asked
  const coarse = matchMedia('(pointer: coarse)').matches
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const gpu = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  if (/NVIDIA|GeForce|RTX|Radeon (RX|Pro)|Apple M\d/i.test(gpu) && !coarse) return 'high'
  if (coarse || /Intel.*(HD|UHD) Graphics/i.test(gpu) || navigator.hardwareConcurrency <= 4) return 'low'
  return 'medium'
}

export async function startCampus(fail: (reason?: unknown) => void) {
  progress(12, 'Preparing materials')
  await Promise.all([
    loadEmblem(),
    ...['500 40px "Fraunces Variable"', '400 40px "Inter Variable"', '600 40px "Inter Variable"'].map((font) => document.fonts.load(font)),
  ])
  await prepareMaterials((done, total) => progress(12 + (done / total) * 58, 'Preparing materials'))
  progress(74, 'Building the rooms')
  // Let the label paint before the longest synchronous step
  await new Promise((resolve) => setTimeout(resolve, 30))

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const { set } = useCampus.getState()
  set({ quality: guessQuality(), pinned: new URLSearchParams(location.search).has('quality'), reducedMotion: motion.matches })
  motion.addEventListener('change', () => set({ reducedMotion: motion.matches }))

  const host = document.createElement('div')
  host.id = 'campus'
  document.body.prepend(host)
  const app = createRoot(host, { onUncaughtError: (error) => stop(error) })
  const stop = (reason?: unknown) => {
    queueMicrotask(() => {
      app.unmount()
      host.remove()
      fail(reason)
    })
  }
  app.render(
    <App
      onFail={() => stop('The graphics context was lost.')}
      onReady={() => {
        progress(100, 'Ready')
        document.documentElement.classList.add('campus-ready')
        set({ ready: true })
        nav.arrive()
      }}
    />,
  )
  progress(88, 'Turning on the lights')
  // Lets scripted recordings and browser tests read and steer the campus
  Object.assign(window, { niitCampus: { nav, live, store: useCampus, talk: useTalk } })
}
