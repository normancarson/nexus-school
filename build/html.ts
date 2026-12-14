import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'

/**
 * The public pages are plain, hand-editable HTML files in the repository root.
 * This plugin expands the shared pieces (`<!-- @header -->` and friends), turns
 * `<i class="fas fa-name">` into inline SVG, and exposes each page's <main> as an
 * importable fragment (`import html from '/about.html?fragment'`) so the 3D campus
 * shows exactly the same content without a second copy.
 */
const ROOT = path.resolve(import.meta.dirname, '..')
const SITE = 'https://www.niit.space'
const FA = path.join(ROOT, 'node_modules/@fortawesome/fontawesome-free')

const partial = (name: string) => fs.readFileSync(path.join(ROOT, 'partials', `${name}.html`), 'utf8')

const aliases = new Map<string, string>()
const meta = JSON.parse(fs.readFileSync(path.join(FA, 'metadata/icon-families.json'), 'utf8')) as Record<string, { aliases?: { names?: string[] } }>
for (const [name, icon] of Object.entries(meta)) for (const alias of icon.aliases?.names ?? []) aliases.set(alias, name)

const icons = new Map<string, string>()
function icon(name: string) {
  if (!icons.has(name)) {
    const file = path.join(FA, 'svgs/solid', `${aliases.get(name) ?? name}.svg`)
    const svg = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/, '')
    icons.set(name, svg.replace('<svg ', '<svg class="icon-svg" aria-hidden="true" focusable="false" '))
  }
  return icons.get(name)!
}

const organization = {
  '@context': 'https://schema.org',
  '@type': 'EducationalOrganization',
  '@id': `${SITE}/#organization`,
  name: 'Nexus Institute of Innovation & Technology',
  alternateName: 'NIIT',
  url: `${SITE}/`,
  logo: `${SITE}/logo.png`,
  slogan: 'Innovate. Connect. Transform.',
  description:
    'A hybrid learning facilitation center in Kigali, Rwanda that supports students enrolled in internationally accredited online degree programs. NIIT does not award degrees itself.',
  telephone: '+250786498103',
  email: 'info@niit.space',
  address: { '@type': 'PostalAddress', streetAddress: 'Norrsken House Kigali', addressLocality: 'Kigali', addressCountry: 'RW' },
  sameAs: ['https://www.instagram.com/official_nexusiit/', 'https://niitunified.space/'],
}

export function expand(html: string) {
  return html
    .replace('<!-- @header -->', () => partial('header'))
    .replace('<!-- @footer -->', () => partial('footer'))
    .replace('<!-- @journey -->', () => partial('journey'))
    .replace('<!-- @year -->', String(new Date().getFullYear()))
    .replace(/<i class="fas fa-([a-z0-9-]+)"[^>]*><\/i>/g, (_, name: string) => icon(name))
}

/**
 * Runs before the first paint: decides between the 3D campus and the Classic View so
 * that neither flashes while the other loads. A choice made with ?view= is remembered.
 */
const CHOOSE_VIEW = `(function () {
    var asked = new URLSearchParams(location.search).get('view'), saved = null
    try { if (asked) localStorage.setItem('niit-view', asked); saved = localStorage.getItem('niit-view') } catch (e) {}
    var view = asked || saved, root = document.documentElement
    var gl = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2')
    if (!gl) { root.classList.add('no-webgl'); return }
    var info = gl.getExtension('WEBGL_debug_renderer_info')
    var software = info && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext()
    var light = software || (navigator.connection && navigator.connection.saveData) || location.hash
    if (view === 'classic' || (!asked && light)) return
    root.classList.add('campus')
  })()`

function head(file: string, html: string) {
  const name = path.basename(file, '.html')
  const url = `${SITE}/${name === 'index' ? '' : name}`
  const title = html.match(/<title>(.*?)<\/title>/)?.[1] ?? 'NIIT'
  const description = html.match(/name="description" content="(.*?)"/)?.[1] ?? ''
  const script = name === 'index' ? '/src/home.ts' : '/src/classic.ts'
  return `<meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#0A1020">
  <link rel="canonical" href="${url}">
  <link rel="icon" type="image/png" href="/favicon.png">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="NIIT">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}/og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(organization)}</script>
  ${name === 'index' ? `<script>${CHOOSE_VIEW}</script>\n  ` : ''}<link rel="stylesheet" href="/src/styles/pages.css">
  <script type="module" src="${script}"></script>`
}

export const PAGES = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'))

export function htmlPages(): Plugin {
  return {
    name: 'niit-html-pages',
    enforce: 'pre',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) => expand(html.replace('<!-- @head -->', () => head(ctx.filename, html))),
    },
    load(id) {
      const [file, query] = id.split('?')
      if (query !== 'fragment') return null
      this.addWatchFile(file)
      const html = fs.readFileSync(file, 'utf8')
      const main = html.match(/<main id="main">([\s\S]*)<\/main>/)?.[1] ?? ''
      return { code: `export default ${JSON.stringify(expand(main))}`, moduleType: 'js' }
    },
    // Match Vercel's cleanUrls behaviour locally: /about serves about.html
    configureServer: (server) => void server.middlewares.use(cleanUrls),
    configurePreviewServer: (server) => void server.middlewares.use(cleanUrls),
  }
}

function cleanUrls(req: { url?: string }, _res: unknown, next: () => void) {
  const [pathname, search] = (req.url ?? '/').split('?')
  const file = pathname === '/admin' || pathname === '/dashboard' ? `${pathname}.html` : PAGES.includes(`${pathname.slice(1)}.html`) ? `${pathname}.html` : null
  if (file) req.url = `${file}${search ? `?${search}` : ''}`
  next()
}
