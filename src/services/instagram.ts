import type { InstagramPost } from '../../api/instagram'

export type { InstagramPost }
export const INSTAGRAM_URL = 'https://www.instagram.com/official_nexusiit/'

let request: Promise<InstagramPost[]> | undefined

/** Latest posts, or an empty list when the live feed is not available. */
export function getPosts(): Promise<InstagramPost[]> {
  request ??= fetch('/api/instagram')
    .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : { posts: [] }))
    .then((body: { posts?: InstagramPost[] }) => body.posts ?? [])
    .catch(() => [])
  return request
}
