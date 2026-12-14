import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { localApi } from './build/api.ts'
import { htmlPages, PAGES } from './build/html.ts'

export default defineConfig(({ mode }) => {
  // Server-only variables for the local /api functions; never exposed to the client bundle.
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'INSTAGRAM_'))
  return {
    appType: 'mpa',
    plugins: [htmlPages(), localApi(), react()],
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 1500, // three.js, loaded only when the 3D campus starts
      rollupOptions: { input: PAGES.map((f) => path.resolve(import.meta.dirname, f)) },
    },
  }
})
