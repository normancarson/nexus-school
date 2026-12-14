import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GET, resetCache } from '../api/instagram'

const call = (query = '') => GET(new Request(`http://localhost/api/instagram${query}`))
const media = (id: string, day: string) => ({
  id, media_type: 'IMAGE', media_url: `https://cdn.example/${id}.jpg`, timestamp: `${day}T10:00:00+0000`, permalink: `https://www.instagram.com/p/${id}/`,
})

beforeEach(() => {
  resetCache()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('reports when no token is configured instead of inventing posts', async () => {
  vi.stubEnv('INSTAGRAM_ACCESS_TOKEN', '')
  expect(await (await call()).json()).toEqual({ status: 'not_configured', posts: [] })
})

it('returns posts newest first without exposing the token or source urls', async () => {
  vi.stubEnv('INSTAGRAM_ACCESS_TOKEN', 'IGsecret')
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: [media('a', '2026-01-01'), media('b', '2026-03-01')] })))
  const text = await (await call()).text()
  expect(JSON.parse(text).posts.map((p: { id: string }) => p.id)).toEqual(['b', 'a'])
  expect(text).not.toContain('IGsecret')
  expect(text).not.toContain('cdn.example')
})

it('only proxies images that belong to the feed', async () => {
  vi.stubEnv('INSTAGRAM_ACCESS_TOKEN', 'IGsecret')
  const fetcher = vi.fn(async (url: URL | string) =>
    String(url).includes('cdn.example') ? new Response('x', { headers: { 'content-type': 'image/jpeg' } }) : Response.json({ data: [media('a', '2026-01-01')] }),
  )
  vi.stubGlobal('fetch', fetcher)
  expect((await call('?image=a')).headers.get('content-type')).toBe('image/jpeg')
  expect((await call('?image=https://evil.example/')).status).toBe(404)
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('degrades quietly when Instagram is down', async () => {
  vi.stubEnv('INSTAGRAM_ACCESS_TOKEN', 'IGsecret')
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
  expect(await (await call()).json()).toEqual({ status: 'unavailable', posts: [] })
})
