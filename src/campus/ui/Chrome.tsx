import { useEffect, useRef, useState } from 'react'
import { DIRECTORY, PORTAL_URL, SECTION_INFO } from '../content'
import { useCampus } from '../store'
import { nav } from '../world/navigator'
import { SECTIONS } from '../world/tour'
import { Minimap } from './Minimap'

export function Header() {
  const [menu, setMenu] = useState(false)
  const open = useCampus((s) => s.open)
  const button = useRef<HTMLButtonElement>(null!)
  useEffect(() => {
    if (!menu) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenu(false)
      button.current.focus()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [menu])
  const show = (page: string, anchor?: string) => {
    setMenu(false)
    open({ kind: 'page', page, anchor })
  }
  return (
    <header className="campus-bar">
      <a href="/" className="brand" aria-label="NIIT, back to the start of the campus" onClick={(e) => { e.preventDefault(); setMenu(false); nav.goTo('exterior') }}>
        <img src="/emblem.png" alt="" width="44" height="50" />
        <span className="brand-text"><strong>NIIT</strong><small>Nexus Institute of Innovation &amp; Technology</small></span>
      </a>
      <nav aria-label="Main" className="campus-links">
        <button type="button" onClick={() => show('about')}>About</button>
        <button type="button" onClick={() => show('programs')}>Programs</button>
        <button type="button" onClick={() => show('admissions')}>Admissions</button>
        <button type="button" onClick={() => show('student-life')}>Student Life</button>
        <button type="button" onClick={() => show('contact')}>Contact</button>
      </nav>
      <div className="campus-links campus-links-end">
        <button type="button" ref={button} aria-expanded={menu} aria-controls="campus-menu" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <a className="portal" href={PORTAL_URL} target="_blank" rel="noopener">Student Portal<span className="sr-only"> (NIIT Unified, opens in a new tab)</span></a>
        <button type="button" className="apply" onClick={() => show('admissions', 'apply-form')}>Apply</button>
      </div>
      <div id="campus-menu" className="campus-menu" hidden={!menu}>
        <div>
          <h2>Read about NIIT</h2>
          <ul>{DIRECTORY.map(([page, label]) => <li key={page}><button type="button" onClick={() => show(page)}>{label}</button></li>)}</ul>
        </div>
        <div>
          <h2>Go to a place</h2>
          <ul>{SECTIONS.map((id) => <li key={id}><button type="button" onClick={() => { setMenu(false); nav.goTo(id) }}>{SECTION_INFO[id].nav}</button></li>)}
            <li><button type="button" onClick={() => { setMenu(false); nav.flyover() }}>Campus from above</button></li>
          </ul>
        </div>
        <div>
          <h2>Other ways in</h2>
          <ul>
            <li><a href={PORTAL_URL} target="_blank" rel="noopener">Student Portal login<span className="sr-only"> (opens in a new tab)</span></a></li>
            <li><a href="/?view=classic">Classic View, without 3D</a></li>
          </ul>
          <p>The campus is an original architectural interpretation of NIIT, not a replica of a real building.</p>
        </div>
      </div>
    </header>
  )
}

/** Title, short text and actions for the place the visitor is in. */
export function Section() {
  const id = useCampus((s) => s.section)
  const mode = useCampus((s) => s.mode)
  const seated = useCampus((s) => s.seated)
  const travelling = useCampus((s) => s.travelling)
  const escorted = useCampus((s) => s.escorted)
  const info = SECTION_INFO[id]
  const index = SECTIONS.indexOf(id)
  return (
    <section id="campus-section" className="campus-section" tabIndex={-1} aria-label="Where you are" inert={escorted} data-travelling={travelling || escorted || undefined}>
      <div key={id} className="campus-copy" aria-live="polite">
        <p className="place">{info.nav}</p>
        {id === 'exterior' ? <h1>{info.title}</h1> : <h2>{info.title}</h2>}
        <p>{info.text}</p>
        <div className="campus-actions">
          {info.actions.map((a, i) => a.href
            ? <a key={a.label} className={i ? 'ghost' : 'solid'} href={a.href} target="_blank" rel="noopener">{a.label}<span className="sr-only"> (opens niitunified.space in a new tab)</span></a>
            : <button key={a.label} type="button" className={i ? 'ghost' : 'solid'} onClick={a.run}>{a.label}</button>)}
          {seated && <button type="button" className="ghost" onClick={() => nav.resetLook()}>Reset view</button>}
          {seated && <button type="button" className="ghost" onClick={() => nav.stand()}>Stand up</button>}
        </div>
      </div>
      {mode === 'guided' && (
        <div className="campus-steps">
          <button type="button" disabled={!index || travelling} onClick={() => nav.goTo(SECTIONS[index - 1])}>Back</button>
          <ol aria-hidden="true">{SECTIONS.map((s, i) => <li key={s} data-done={i <= index || undefined} />)}</ol>
          <button type="button" disabled={index === SECTIONS.length - 1 || travelling} onClick={() => nav.goTo(SECTIONS[index + 1])}>Next</button>
        </div>
      )}
    </section>
  )
}

export function Controls() {
  const mode = useCampus((s) => s.mode)
  const seated = useCampus((s) => s.seated)
  const travelling = useCampus((s) => s.travelling)
  const touch = matchMedia('(pointer: coarse)').matches
  const help = seated
    ? touch ? 'Drag to look around.' : 'Drag or use the arrow keys to look around.'
    : mode === 'guided'
      ? touch ? 'Swipe up to walk on.' : 'Scroll to walk on. Drag to look around.'
      : touch ? 'Tap the floor to walk. Drag to look.' : 'Click the floor or use W A S D to walk. Drag to look.'
  return (
    <div className="campus-controls">
      <Minimap />
      <div className="mode" role="group" aria-label="How to move">
        <button type="button" aria-pressed={mode === 'guided'} disabled={travelling} onClick={() => nav.setMode('guided')}>Guided tour</button>
        <button type="button" aria-pressed={mode === 'free'} disabled={travelling} onClick={() => nav.setMode('free')}>Explore freely</button>
      </div>
      <p className="help">{help}</p>
      {mode === 'free' && !seated && <Pad />}
    </div>
  )
}

/** Hold-to-move buttons for touch screens and anyone who prefers buttons to keys. */
function Pad() {
  const hold = (key: 'forward' | 'turn', value: number) => ({
    onPointerDown: () => nav.hold(key, value),
    onPointerUp: () => nav.hold(key, 0),
    onPointerLeave: () => nav.hold(key, 0),
    onPointerCancel: () => nav.hold(key, 0),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      nav.hold(key, value)
    },
    onKeyUp: () => nav.hold(key, 0),
    onBlur: () => nav.hold(key, 0),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  return (
    <div className="pad" role="group" aria-label="Walk">
      <button type="button" aria-label="Turn left" {...hold('turn', -1)}>↶</button>
      <button type="button" aria-label="Walk forward" {...hold('forward', 1)}>↑</button>
      <button type="button" aria-label="Walk back" {...hold('forward', -1)}>↓</button>
      <button type="button" aria-label="Turn right" {...hold('turn', 1)}>↷</button>
    </div>
  )
}
