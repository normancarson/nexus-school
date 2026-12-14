import { create } from 'zustand'
import type { ZoneId } from './world/layout'
import type { SectionId } from './world/tour'

export type Quality = 'high' | 'medium' | 'low'
export type Mode = 'guided' | 'free'

/** What the side panel shows: a site page, or one of the campus-only panels. */
export type Panel =
  | { kind: 'page'; page: string; anchor?: string }
  | { kind: 'gallery' }
  | { kind: 'reception' }
  | { kind: 'unified' }
  | { kind: 'testimonials' }
  | { kind: 'robot'; id: RobotId }
  | { kind: 'topic'; id: string }

export type RobotId = 'arm' | 'humanoid' | 'assistant' | 'carrier'

interface CampusState {
  ready: boolean
  mode: Mode
  section: SectionId
  zone: ZoneId
  seated: boolean
  travelling: boolean
  /** True during the flight above the campus. */
  aloft: boolean
  /** True while the student walks the visitor to class. */
  escorted: boolean
  /** True while a reduced-motion camera cut is hidden behind a fade. */
  cutting: boolean
  panel: Panel | null
  quality: Quality
  /** Set by ?quality= ; stops automatic adjustment. */
  pinned: boolean
  reducedMotion: boolean
  /** Increments each time a robot is asked to demonstrate. */
  demos: Record<RobotId, number>
  set: (patch: Partial<CampusState>) => void
  open: (panel: Panel) => void
  demo: (id: RobotId) => void
}

export const useCampus = create<CampusState>((set) => ({
  ready: false,
  mode: 'guided',
  section: 'exterior',
  zone: 'exterior',
  seated: false,
  travelling: false,
  aloft: false,
  escorted: false,
  cutting: false,
  panel: null,
  quality: 'medium',
  pinned: false,
  reducedMotion: false,
  demos: { arm: 0, humanoid: 0, assistant: 0, carrier: 0 },
  set,
  open: (panel) => set({ panel }),
  demo: (id) => set((s) => ({ demos: { ...s.demos, [id]: s.demos[id] + 1 } })),
}))

/** Per-frame values that must not trigger React renders. */
export const live = {
  x: 15,
  z: 41,
  yaw: 0,
  pitch: 0,
  scroll: 0,
  doors: 0,
}
