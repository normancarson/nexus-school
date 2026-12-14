import { useEffect, useRef } from 'react'
import { go, page, type Action } from '../content'
import { useCampus } from '../store'
import { walkToClass } from '../student/Student'
import { LINE_AT, LINES, talk, useTalk, type LineId } from '../student/talk'
import { nav } from '../world/navigator'

const walk: Action = { label: 'Walk to class with me', run: walkToClass }
const programs = page('Explore Our Programs', 'programs')
const apply = page('Start Your Application', 'admissions', 'apply-form')

/** A natural next step after each line, next to those of the place itself. */
const NEXT: Partial<Record<LineId, Action[]>> = {
  hello: [walk],
  entrance: [walk],
  reception: [walk],
  robotics: [go('Discover Your Pathway', 'pathways')],
  ai: [go('Discover Your Pathway', 'pathways')],
  pathways: [page('Take Your First Step', 'admissions')],
  classroom: [programs, apply],
  next: [programs, page('Take Your First Step', 'admissions')],
  seat: [programs],
  admissions: [programs],
  information: [page('Join the NIIT Community', 'admissions')],
}

/** Captions and controls for the student robot. The campus works the same without it. */
export function Companion() {
  const { line, phrase, speaking, sound, small, away } = useTalk()
  const escorted = useCampus((s) => s.escorted)
  const aloft = useCampus((s) => s.aloft)
  const box = useRef<HTMLDivElement>(null)

  // On a phone the card makes room again once its line is over
  useEffect(() => {
    if (!line || speaking || escorted || !matchMedia('(max-width: 800px)').matches) return
    const timer = setTimeout(() => {
      if (!box.current?.contains(document.activeElement)) useTalk.setState({ line: null })
    }, 9000)
    return () => clearTimeout(timer)
  }, [line, speaking, escorted])

  if (aloft) return null
  if (away || small || !line) {
    const call = () => {
      talk.send(false)
      talk.say(LINE_AT[useCampus.getState().section])
    }
    return (
      <div className="companion companion-small">
        <button type="button" onClick={call}><Face />{away ? 'Bring back the student guide' : 'Talk to the student guide'}</button>
      </div>
    )
  }
  const { phrases } = LINES[line]
  return (
    <div ref={box} className="companion" role="region" aria-label="Student guide">
      <div className="companion-head">
        <Face />
        <p>Student guide</p>
        <button type="button" aria-pressed={sound} onClick={() => talk.setSound(!sound)}>{sound ? 'Mute' : 'Hear me'}</button>
        <button type="button" onClick={talk.replay}>Replay</button>
        <button type="button" onClick={() => { talk.hush(); useTalk.setState({ small: true }) }}>Minimize</button>
      </div>
      {/* Screen readers get the whole message once; the caption follows the voice */}
      <p className="sr-only" aria-live="polite">{phrases.join(' ')}</p>
      <p className="caption" aria-hidden="true" key={`${line}${phrase}`}>{phrases[phrase]}</p>
      <div className="campus-actions">
        {escorted
          ? <button type="button" className="ghost" onClick={() => nav.leaveGuide()}>Stop here and look around</button>
          : NEXT[line]?.map((a, i) => <button key={a.label} type="button" className={i ? 'ghost' : 'solid'} onClick={a.run}>{a.label}</button>)}
        {!escorted && <button type="button" className="dismiss" onClick={() => talk.send(true)}>Hide guide</button>}
      </div>
    </div>
  )
}

function Face() {
  return (
    <svg className="face" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
      <path d="M5 21a15 15 0 0 1 30 0" fill="none" stroke="#d4a437" strokeWidth="3" />
      <circle cx="20" cy="21" r="14" fill="#f1f3f7" />
      <rect x="8.5" y="14" width="23" height="14.5" rx="7" fill="#080d18" />
      <path d="M13 20.5q2-3 4 0M23 20.5q2-3 4 0" fill="none" stroke="#5fe3e4" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17 24.2q3 2.2 6 0" fill="none" stroke="#f2c14e" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="2.5" y="17" width="5" height="9" rx="2.4" fill="#22376f" /><rect x="32.5" y="17" width="5" height="9" rx="2.4" fill="#22376f" />
    </svg>
  )
}
