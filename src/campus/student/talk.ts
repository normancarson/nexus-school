import { create } from 'zustand'
import { useCampus } from '../store'
import type { SectionId } from '../world/tour'
import data from './lines.json'
import type { Gesture } from './motion'

/** The student's lines. Recordings and timings are made by build/voice/make_voice.py. */
export type LineId = keyof typeof data
export interface Line { phrases: string[]; times: number[][]; seconds: number; mouth: string }
export const LINES = data as Record<LineId, Line>

/** What the student's hands do during each phrase. */
export const ACTING: Record<LineId, Gesture[]> = {
  hello: ['wave', 'heart', 'present', 'open', 'beckon'],
  entrance: ['wave', 'beckon'],
  reception: ['present', 'beckon'],
  walk: ['beckon', 'idle'],
  robotics: ['heart', 'present'],
  ai: ['open', 'present'],
  pathways: ['open', 'present'],
  classroom: ['present', 'open', 'open', 'present', 'heart'],
  next: ['open', 'present', 'present', 'wave'],
  seat: ['present', 'open'],
  admissions: ['open', 'present'],
  unified: ['wave', 'present'],
  information: ['heart', 'wave'],
}

/** The line that belongs to each stop of the campus. */
export const LINE_AT: Record<SectionId, LineId> = {
  exterior: 'hello', entrance: 'entrance', reception: 'reception', robotics: 'robotics', ai: 'ai', pathways: 'pathways',
  classroom: 'classroom', seat: 'seat', admissions: 'admissions', unified: 'unified', information: 'information',
}

interface TalkState {
  line: LineId | null
  /** Index of the phrase being spoken. */
  phrase: number
  speaking: boolean
  /** The visitor asked to hear the voice. Off until then. */
  sound: boolean
  /** The caption card is reduced to one button. */
  small: boolean
  /** The visitor sent the student away. */
  away: boolean
}
export const useTalk = create<TalkState>(() => ({ line: null, phrase: 0, speaking: false, sound: false, small: false, away: false }))

const heard = new Set<LineId>()
let clock = 0
let audio: HTMLAudioElement | null = null

function play(id: LineId) {
  audio ??= new Audio()
  audio.src = `/voice/${id}.mp3`
  // If the recording cannot play, the captions still run on their own clock
  audio.play().catch(() => (audio = null))
}

export const talk = {
  heard: (id: LineId) => heard.has(id),
  say(id: LineId) {
    heard.add(id)
    audio?.pause()
    clock = 0
    useTalk.setState({ line: id, phrase: 0, speaking: true })
    if (useTalk.getState().sound) play(id)
  },
  replay() {
    const { line } = useTalk.getState()
    if (line) talk.say(line)
  },
  /** Stops speaking and leaves the caption on its last phrase. */
  hush() {
    audio?.pause()
    if (useTalk.getState().speaking) useTalk.setState({ speaking: false })
  },
  setSound(sound: boolean) {
    useTalk.setState({ sound })
    if (sound) talk.replay()
    else audio?.pause()
  },
  send(away: boolean) {
    if (away) talk.hush()
    useTalk.setState({ away, small: false })
  },
  /** Advances the current line and returns how far the mouth is open. */
  tick(dt: number): number {
    const { line, speaking, sound, phrase } = useTalk.getState()
    if (!line || !speaking) return 0
    const { times, seconds, mouth } = LINES[line]
    const voiced = sound && audio && !audio.paused && audio.currentTime > 0
    clock = voiced ? audio!.currentTime : clock + dt
    let now = 0
    for (let i = 0; i < times.length; i++) if (clock >= times[i][0] - 0.12) now = i
    if (now !== phrase) useTalk.setState({ phrase: now })
    if (clock >= seconds) useTalk.setState({ speaking: false })
    return Number(mouth[Math.floor(clock * 20)] ?? 0) / 9
  },
}

// A side panel or another browser tab takes the visitor's attention
useCampus.subscribe((s, before) => { if (s.panel && !before.panel) talk.hush() })
document.addEventListener('visibilitychange', () => { if (document.hidden) talk.hush() })
