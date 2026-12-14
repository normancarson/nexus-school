import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { GET } from '../api/instagram.ts'

/** Runs the Vercel functions in /api during `vite dev` and `vite preview`. */
export function localApi(): Plugin {
  const handle = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/instagram')) return next()
    const response = await GET(new Request(new URL(req.url, 'http://localhost')))
    res.statusCode = response.status
    response.headers.forEach((value, key) => res.setHeader(key, value))
    res.end(Buffer.from(await response.arrayBuffer()))
  }
  return {
    name: 'niit-local-api',
    configureServer: (server) => void server.middlewares.use(handle),
    configurePreviewServer: (server) => void server.middlewares.use(handle),
  }
}
