import { useEffect, useRef, useState } from 'react'
import { createNetwork, ringSamples } from '../network'

const Live = () => <p className="live-tag">Runs in your browser. Nothing is sent to a server.</p>

export function NetworkDemo() {
  const canvas = useRef<HTMLCanvasElement>(null!)
  const [run, setRun] = useState(0)
  const [size, setSize] = useState(6)
  const [status, setStatus] = useState({ pass: 0, loss: 0, right: 0 })
  useEffect(() => {
    const ctx = canvas.current.getContext('2d')!
    const samples = ringSamples(120)
    const network = createNetwork(size)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const N = 44
    const px = canvas.current.width
    const cell = px / N
    let pass = 0
    let frame = 0
    const paint = (loss: number) => {
      ctx.clearRect(0, 0, px, px)
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const p = network.predict(((i + 0.5) / N) * 4 - 2, ((j + 0.5) / N) * 4 - 2)
        ctx.fillStyle = p > 0.5 ? `rgba(212,164,55,${0.12 + (p - 0.5) * 1.1})` : `rgba(31,108,166,${0.12 + (0.5 - p) * 1.1})`
        ctx.fillRect(i * cell, j * cell, cell, cell)
      }
      let right = 0
      for (const s of samples) {
        if (network.predict(s.x, s.y) > 0.5 === (s.label === 1)) right++
        ctx.beginPath()
        ctx.arc(((s.x + 2) / 4) * px, ((s.y + 2) / 4) * px, 6, 0, 7)
        ctx.fillStyle = s.label ? '#7d5a0c' : '#0b1f4d'
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 2
        ctx.stroke()
      }
      setStatus({ pass, loss, right: Math.round((right / samples.length) * 100) })
    }
    const step = () => {
      let loss = 0
      for (let k = 0; k < (still ? 600 : 3); k++) {
        loss = network.train(samples, 0.05)
        pass++
      }
      paint(loss)
      if (pass < 600) frame = requestAnimationFrame(step)
    }
    if (run) step()
    else paint(network.train(samples, 0))
    return () => cancelAnimationFrame(frame)
  }, [run, size])
  return (
    <>
      <h3>Train a neural network</h3>
      <p>The points cannot be separated by a straight line. Training bends the boundary until it fits.</p>
      <canvas ref={canvas} width={440} height={440} role="img" aria-label="Map of the network’s decision boundary over the sample points" />
      <p className="readout"><span>Pass {status.pass}</span><span>Error {status.loss.toFixed(3)}</span><span>Correct {status.right}%</span></p>
      <label>Hidden units: {size}<input type="range" min={1} max={12} value={size} onChange={(e) => setSize(Number(e.target.value))} /></label>
      <button type="button" className="btn btn-navy" onClick={() => setRun(run + 1)}>{run ? 'Train again' : 'Train'}</button>
      <Live />
    </>
  )
}

/** A simple street scene to start from. */
function drawStreet(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#8fb7dd')
  g.addColorStop(1, '#f3d9b0')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const block = (c: string, x: number, y: number, bw: number, bh: number) => {
    ctx.fillStyle = c
    ctx.fillRect(x, y, bw, bh)
  }
  ctx.fillStyle = '#6f8f56'
  ctx.beginPath()
  ctx.moveTo(0, 150)
  ctx.quadraticCurveTo(90, 70, 190, 140)
  ctx.quadraticCurveTo(260, 90, w, 150)
  ctx.lineTo(w, h)
  ctx.lineTo(0, h)
  ctx.fill()
  block('#b5643f', 40, 96, 110, 120)
  block('#e9dfcb', 176, 60, 104, 156)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) block('#26395f', 188 + i * 31, 74 + j * 34, 18, 22)
  for (let i = 0; i < 2; i++) block('#f6e7b2', 56 + i * 48, 116, 28, 32)
  block('#4a4f5c', 0, 216, w, h - 216)
  ctx.fillStyle = '#f5c542'
  ctx.beginPath()
  ctx.arc(272, 34, 18, 0, 7)
  ctx.fill()
}

/** Sobel filter: how quickly brightness changes at each pixel. */
export function EdgeDemo() {
  const source = useRef<HTMLCanvasElement>(null!)
  const result = useRef<HTMLCanvasElement>(null!)
  const [threshold, setThreshold] = useState(70)
  const [file, setFile] = useState<File | null>(null)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const ctx = source.current.getContext('2d', { willReadFrequently: true })!
    const { width: w, height: h } = ctx.canvas
    let current = true
    setError('')
    if (!file) {
      drawStreet(ctx, w, h)
      setVersion((v) => v + 1)
      return
    }
    createImageBitmap(file).then((image) => {
      if (!current) return
      const scale = Math.max(w / image.width, h / image.height)
      ctx.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale)
      setVersion((v) => v + 1)
    }, () => current && setError('That file could not be read as an image. Try a JPG or PNG.'))
    return () => { current = false }
  }, [file])

  useEffect(() => {
    if (!version) return
    const { width: w, height: h } = source.current
    const pixels = source.current.getContext('2d')!.getImageData(0, 0, w, h).data
    const grey = new Float32Array(w * h)
    for (let i = 0; i < grey.length; i++) grey[i] = pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114
    const ctx = result.current.getContext('2d')!
    const image = ctx.createImageData(w, h)
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const gx = grey[i - w + 1] + 2 * grey[i + 1] + grey[i + w + 1] - grey[i - w - 1] - 2 * grey[i - 1] - grey[i + w - 1]
      const gy = grey[i + w - 1] + 2 * grey[i + w] + grey[i + w + 1] - grey[i - w - 1] - 2 * grey[i - w] - grey[i - w + 1]
      image.data.set(Math.hypot(gx, gy) > threshold ? [230, 180, 34, 255] : [10, 16, 32, 255], i * 4)
    }
    ctx.putImageData(image, 0, 0)
  }, [version, threshold])

  return (
    <>
      <h3>Find the edges</h3>
      <p>A small filter slides over every pixel and measures how sharply brightness changes.</p>
      <div className="pair">
        <canvas ref={source} width={300} height={240} role="img" aria-label="Original picture" />
        <canvas ref={result} width={300} height={240} role="img" aria-label="Edges found in the picture" />
      </div>
      <label>Sensitivity threshold: {threshold}<input type="range" min={15} max={300} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} /></label>
      <label>Try your own picture<input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      {error && <p role="alert" className="form-status" data-state="error">{error}</p>}
      <Live />
    </>
  )
}

const sha256 = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('')

const EVIDENCE = 'Evidence item 14, collected 09:20'

export function HashDemo() {
  const [text, setText] = useState(EVIDENCE)
  const [hash, setHash] = useState('')
  const [original, setOriginal] = useState('')
  useEffect(() => void sha256(EVIDENCE).then(setOriginal), [])
  useEffect(() => {
    let current = true
    void sha256(text).then((h) => current && setHash(h))
    return () => { current = false }
  }, [text])
  const changed = [...hash].filter((c, i) => c !== original[i]).length
  return (
    <>
      <h3>Fingerprint some data</h3>
      <p>Change one character and the SHA-256 fingerprint becomes completely different. Please do not type a real password.</p>
      <label>Data<input type="text" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} /></label>
      <p className="hash">{[...hash].map((c, i) => (c === original[i] ? c : <mark key={i}>{c}</mark>))}</p>
      <p role="status"><strong>{changed ? `${changed} of 64 digits changed. This is not the original.` : 'Matches the original fingerprint.'}</strong></p>
      <Live />
    </>
  )
}

const FIELDS = [
  ['role', 'Act as', 'a patient statistics tutor'],
  ['task', 'Task', 'explain the difference between correlation and causation'],
  ['context', 'Context', 'I am a first-year student and English is my second language'],
  ['format', 'Answer format', 'three short paragraphs, then one practice question'],
] as const

export function PromptDemo() {
  const [parts, setParts] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map(([id, , value]) => [id, value])))
  const [copied, setCopied] = useState('')
  const on = (id: string) => parts[id].trim()
  const prompt = [
    on('role') && `Act as ${on('role')}.`,
    on('task') && `Your task: ${on('task')}.`,
    on('context') && `Context: ${on('context')}.`,
    on('format') && `Answer with ${on('format')}.`,
    'If something is unclear, ask me before you answer.',
  ].filter(Boolean).join('\n')
  const copy = () => navigator.clipboard.writeText(prompt).then(() => setCopied('Copied'), () => setCopied('Copying is blocked here. Select the text instead.'))
  return (
    <>
      <h3>Build a prompt</h3>
      <p>Fill in the four parts, then use the result in the AI assistant you prefer.</p>
      {FIELDS.map(([id, label]) => (
        <label key={id}>{label}<input type="text" maxLength={240} value={parts[id]} onChange={(e) => { setParts({ ...parts, [id]: e.target.value }); setCopied('') }} /></label>
      ))}
      <pre>{prompt}</pre>
      <button type="button" className="btn btn-navy" onClick={copy}>Copy prompt</button>
      <p role="status">{copied}</p>
      <p className="live-tag">This builds text only. It is not connected to an AI model.</p>
    </>
  )
}
