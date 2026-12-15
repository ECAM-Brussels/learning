/// <reference types="./node_modules/@solidjs/vite-plugin/virtual-modules" />
import type { Serve } from 'bun'

// The server bundle (entry: `virtual:solid-ssr-handler`) only exists after `vite build`,
// so it is imported through a non-literal specifier and typed from the plugin's declarations.
const { handleRequest } = (await import(
  new URL('./dist/server/server.js', import.meta.url).href
)) as typeof import('virtual:solid-ssr-handler')

const MIME: Partial<Record<string, string>> = {
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

// The deployment renders the build's videos into this volume (docker-compose.yaml), named after what produces them.
const videoFolder = process.env.VIDEO_FOLDER ?? '/videos'
const videoPath = /^\/videos\/([0-9a-f]{16}\.(mp4|vtt))$/
const videoTypes: Partial<Record<string, string>> = {
  mp4: 'video/mp4',
  vtt: 'text/vtt; charset=utf-8',
}

export default {
  async fetch(request) {
    const path = new URL(request.url).pathname
    const [, video, type = ''] = videoPath.exec(path) ?? []
    if (video) {
      // Bun answers the ranges a player asks for to seek.
      const file = Bun.file(`${videoFolder}/${video}`)
      if (!(await file.exists())) return new Response('No such video', { status: 404 })
      return new Response(file, {
        headers: {
          'Content-Type': videoTypes[type] ?? 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      })
    }
    const ext = path.slice(path.lastIndexOf('.'))
    if (path !== '/' && !path.includes('..')) {
      const file = Bun.file(`./dist/client${path}`)
      if (await file.exists()) {
        return new Response(file, {
          headers: { 'Content-Type': MIME[ext] ?? 'application/octet-stream' },
        })
      }
    }

    try {
      return await handleRequest(request)
    } catch (error) {
      return new Response(error instanceof Error ? error.message : 'Internal Server Error', {
        status: 500,
      })
    }
  },
} satisfies Serve.Options<undefined>
