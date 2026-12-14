import { useEffect, useRef, useState } from 'react'
import { enhance } from '../../enhance'
import { DIRECTORY, PORTAL_URL, ROBOTS, SECTION_INFO } from '../content'
import { useCampus, type Panel as PanelState } from '../store'
import { TOPICS } from '../topics'
import { nav } from '../world/navigator'
import type { SectionId } from '../world/tour'
import { EdgeDemo, HashDemo, NetworkDemo, PromptDemo } from './demos'

/** Page content comes from the same HTML files as the Classic View. */
const PAGES = import.meta.glob<string>(['/*.html', '!/index.html'], { query: '?fragment', import: 'default' })

const titleOf = (panel: PanelState) => {
  switch (panel.kind) {
    case 'page': return DIRECTORY.find(([id]) => id === panel.page)?.[1] ?? 'NIIT'
    case 'gallery': return 'Live from NIIT'
    case 'reception': return 'Reception'
    case 'unified': return 'NIIT Unified'
    case 'testimonials': return 'Student voices'
    case 'robot': return ROBOTS[panel.id].title
    case 'topic': return TOPICS.find((t) => t.id === panel.id)!.title
  }
}

export function Panel() {
  const panel = useCampus((s) => s.panel)
  const dialog = useRef<HTMLDialogElement>(null!)
  const body = useRef<HTMLDivElement>(null!)
  const opener = useRef<Element | null>(null)
  useEffect(() => {
    if (!panel) return
    if (!dialog.current.open) {
      opener.current = document.activeElement
      dialog.current.showModal()
      nav.pause(true)
    }
    body.current.scrollTop = 0
  }, [panel])

  // Runs at once when we close the panel ourselves, or from the close event after Escape
  const closed = () => {
    if (!useCampus.getState().panel) return
    useCampus.getState().set({ panel: null })
    nav.pause(false)
    if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus({ preventScroll: true })
  }
  const close = () => {
    dialog.current.close()
    closed()
  }

  /** Site links inside a panel open in the panel instead of leaving the campus. */
  const follow = (e: React.MouseEvent) => {
    const link = (e.target as Element).closest('a')
    if (!link || link.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey || link.origin !== location.origin) return
    const page = link.pathname.slice(1) || 'index'
    if (link.search.includes('view=classic') || (page !== 'index' && !PAGES[`/${page}.html`])) return
    e.preventDefault()
    if (link.search.includes('view=campus')) return close()
    useCampus.getState().open({ kind: 'page', page, anchor: link.hash.slice(1) || undefined })
  }

  return (
    <dialog ref={dialog} className="campus-panel" aria-labelledby="panel-title" onClose={() => { if (!dialog.current.open) closed() }} onClick={(e) => { if (e.target === dialog.current) close() }}>
      <div className="panel-head">
        <h2 id="panel-title">{panel && titleOf(panel)}</h2>
        <button type="button" onClick={close}>Close</button>
      </div>
      <div ref={body} className="panel-body" onClick={follow}>
        {panel && <Content panel={panel} close={close} />}
      </div>
    </dialog>
  )
}

function Content({ panel, close }: { panel: PanelState; close: () => void }) {
  switch (panel.kind) {
    case 'page': return panel.page === 'index' ? <HomePage anchor={panel.anchor} /> : <SitePage page={panel.page} anchor={panel.anchor} />
    case 'gallery': return <HomePage key="live" only="live" />
    case 'testimonials': return <HomePage key="success" only="success" />
    case 'reception': return <Reception close={close} />
    case 'unified': return <Unified />
    case 'robot': return <Robot id={panel.id} close={close} />
    case 'topic': return <TopicPanel id={panel.id} />
  }
}

const jump = (root: HTMLElement, anchor?: string) => {
  if (anchor) root.querySelector(`#${CSS.escape(anchor)}`)?.scrollIntoView({ block: 'start', behavior: 'instant' })
}

function SitePage({ page, anchor }: { page: string; anchor?: string }) {
  const root = useRef<HTMLDivElement>(null!)
  const [loaded, setLoaded] = useState<{ page: string; ok: boolean } | null>(null)
  useEffect(() => {
    let current = true
    PAGES[`/${page}.html`]().then((html) => {
      if (!current) return
      root.current.innerHTML = html
      enhance(root.current)
      setLoaded({ page, ok: true })
    }, () => current && setLoaded({ page, ok: false }))
    return () => { current = false }
  }, [page])
  const state = loaded?.page === page ? (loaded.ok ? 'ready' : 'failed') : 'loading'
  useEffect(() => {
    if (state === 'ready') jump(root.current, anchor)
  }, [state, anchor])
  return (
    <>
      {state === 'loading' && <p className="panel-pad">Loading…</p>}
      {state === 'failed' && <p className="panel-pad">This page did not load. <a href={`/${page}`} target="_blank" rel="noopener">Open it in a new tab</a>.</p>}
      <div ref={root} className="page-content" hidden={state !== 'ready'} />
    </>
  )
}

/** The home page is already in the document, so its content is borrowed rather than copied. */
function HomePage({ only, anchor }: { only?: string; anchor?: string }) {
  const root = useRef<HTMLDivElement>(null!)
  useEffect(() => {
    const node = document.getElementById(only ?? 'main')!
    const place = document.createComment('')
    node.replaceWith(place)
    root.current.append(node)
    return () => place.replaceWith(node)
  }, [only])
  useEffect(() => jump(root.current, anchor), [anchor])
  return <div ref={root} className="page-content" />
}

const PLACES: [SectionId, string][] = [
  ['robotics', 'Through the glass door on your left'], ['ai', 'Behind the robotics lab'], ['pathways', 'Past the desk, on the right'],
  ['classroom', 'Beyond the pathways hall'], ['admissions', 'Through the door on your right'], ['unified', 'Inside the admissions room'],
]

function Reception({ close }: { close: () => void }) {
  return (
    <div className="panel-pad">
      <p className="lead">Muraho, and welcome to NIIT. Where would you like to go?</p>
      <ul className="choices">
        {PLACES.map(([id, where]) => (
          <li key={id}><button type="button" onClick={() => { close(); nav.goTo(id) }}><strong>{SECTION_INFO[id].nav}</strong><span>{where}</span></button></li>
        ))}
      </ul>
      <h3>Or read about NIIT</h3>
      <ul className="links">{DIRECTORY.map(([page, label]) => <li key={page}><a href={page === 'index' ? '/' : `/${page}`}>{label}</a></li>)}</ul>
      <p className="note">This guide gives set directions. To reach a person, <a href="/contact">contact the team</a>.</p>
    </div>
  )
}

function Unified() {
  const tab = <span className="sr-only"> (opens in a new tab)</span>
  return (
    <div className="panel-pad">
      <h3 className="big">Welcome to NIIT Unified</h3>
      <p className="lead">Your central destination for learning, academic activities, resources, and student engagement.</p>
      <div className="stack">
        <a className="btn btn-primary" href={PORTAL_URL} target="_blank" rel="noopener">Student Login{tab}</a>
        <a className="btn btn-navy" href={PORTAL_URL} target="_blank" rel="noopener">Access Learning Platform{tab}</a>
        <a className="btn btn-line" href="/programs">Explore NIIT Programs</a>
        <a className="btn btn-line" href="/student-life">Discover Student Life</a>
      </div>
      <p className="note">You sign in on niitunified.space, not here. This website never asks for your student password.</p>
      <h3>On the platform</h3>
      <ul className="feature-list">
        <li>Courses, modules, assignments and evaluations</li>
        <li>Learning resources and course packs</li>
        <li>Messages with facilitators and classmates</li>
        <li>Schedules, attendance, grades and progress</li>
      </ul>
      <p><a href="/student-portal#journey">See the steps from visitor to student</a></p>
    </div>
  )
}

function Robot({ id, close }: { id: keyof typeof ROBOTS; close: () => void }) {
  const robot = ROBOTS[id]
  const demo = useCampus((s) => s.demo)
  useEffect(() => demo(id), [id, demo])
  return (
    <div className="panel-pad">
      <p className="lead">{robot.text}</p>
      <ul className="feature-list">{robot.points.map((p) => <li key={p}>{p}</li>)}</ul>
      <div className="stack">
        <button type="button" className="btn btn-primary" onClick={() => demo(id)}>{robot.again}</button>
        {id === 'assistant' && PLACES.map(([place]) => <button key={place} type="button" className="btn btn-line" onClick={() => { close(); nav.goTo(place) }}>Go to: {SECTION_INFO[place].nav}</button>)}
      </div>
      <p className="note">This is an animated 3D demonstration for learning. It does not show equipment installed at NIIT.</p>
    </div>
  )
}

const DEMOS = { network: NetworkDemo, edges: EdgeDemo, hash: HashDemo, prompt: PromptDemo }

function TopicPanel({ id }: { id: string }) {
  const topic = TOPICS.find((t) => t.id === id)!
  const Demo = topic.live && DEMOS[topic.live]
  return (
    <div className="panel-pad">
      <p className="lead">{topic.summary}</p>
      {Demo
        ? <section className="demo" aria-label="Demonstration"><Demo key={id} /></section>
        : <p className="note">The animation on this exhibit is an illustration. It does not run an AI model.</p>}
      <h3>What to know</h3>
      <ul className="feature-list">{topic.points.map((p) => <li key={p}>{p}</li>)}</ul>
      {topic.page && <p><a className="btn btn-navy" href={`/${topic.page.page}${topic.page.anchor && `#${topic.page.anchor}`}`}>{topic.page.label}</a></p>}
      <h3>Other exhibits</h3>
      <ul className="links">{TOPICS.filter((t) => t.id !== id).map((t) => <li key={t.id}><button type="button" onClick={() => useCampus.getState().open({ kind: 'topic', id: t.id })}>{t.title}</button></li>)}</ul>
    </div>
  )
}
