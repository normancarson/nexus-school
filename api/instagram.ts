/**
 * GET /api/instagram            latest posts, newest first
 * GET /api/instagram?image=ID   the preview image of one of those posts
 *
 * The access token stays on the server. Images are proxied because the WebGL gallery
 * cannot use Instagram's CDN directly; only ids present in the feed are accepted.
 */
export interface InstagramPost {
  id: string
  caption: string
  type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM'
  timestamp: string
  permalink: string
  image: string
}

interface GraphMedia {
  id: string
  caption?: string
  media_type: InstagramPost['type']
  media_url?: string
  thumbnail_url?: string
  timestamp: string
  permalink: string
}

const LIMIT = 12
const FRESH_MS = 15 * 60_000
const CACHE = 'public, max-age=300, s-maxage=900, stale-while-revalidate=86400'
let cache: { at: number; media: GraphMedia[] } | undefined

export function resetCache() {
  cache = undefined
}

const previewOf = (m: GraphMedia) => (m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url)

async function loadMedia(): Promise<GraphMedia[]> {
  if (cache && Date.now() - cache.at < FRESH_MS) return cache.media
  const token = process.env.INSTAGRAM_ACCESS_TOKEN
  if (!token) throw new Error('not_configured')
  const userId = process.env.INSTAGRAM_USER_ID || 'me'
  const base = token.startsWith('IG') ? 'https://graph.instagram.com/me' : `https://graph.facebook.com/${encodeURIComponent(userId)}`
  const url = new URL(`${base}/media`)
  url.searchParams.set('fields', 'id,caption,media_type,media_url,thumbnail_url,timestamp,permalink')
  url.searchParams.set('limit', String(LIMIT))
  try {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error(`graph_${response.status}`)
    const body = (await response.json()) as { data?: GraphMedia[] }
    const media = (body.data ?? []).filter(previewOf).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    cache = { at: Date.now(), media }
    return media
  } catch (error) {
    if (cache) return cache.media // keep serving the last good copy
    throw error
  }
}

const json = (body: unknown, status: number, cacheControl: string) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cacheControl } })

export async function GET(request: Request): Promise<Response> {
  const imageId = new URL(request.url, 'http://localhost').searchParams.get('image')
  try {
    const media = await loadMedia()
    if (imageId) return await proxyImage(media.find((m) => m.id === imageId))
    const posts: InstagramPost[] = media.map((m) => ({
      id: m.id,
      caption: m.caption ?? '',
      type: m.media_type,
      timestamp: m.timestamp,
      permalink: m.permalink,
      image: `/api/instagram?image=${encodeURIComponent(m.id)}`,
    }))
    return json({ status: 'live', posts }, 200, CACHE)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const status = message === 'not_configured' ? message : 'unavailable'
    if (status === 'unavailable') console.error('Instagram feed failed:', message)
    if (imageId) return json({ status }, 404, 'no-store')
    return json({ status, posts: [] }, 200, 'public, max-age=60, s-maxage=60')
  }
}

async function proxyImage(media: GraphMedia | undefined) {
  const source = media && previewOf(media)
  if (!source) return json({ status: 'not_found' }, 404, 'no-store')
  const upstream = await fetch(source, { signal: AbortSignal.timeout(8000) })
  const type = upstream.headers.get('content-type') ?? ''
  if (!upstream.ok || !/^image\/(jpeg|png|webp)/.test(type)) return json({ status: 'unavailable' }, 502, 'no-store')
  return new Response(upstream.body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400, s-maxage=604800' } })
}
