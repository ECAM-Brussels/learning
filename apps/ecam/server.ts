/// <reference types="./node_modules/@solidjs/vite-plugin/virtual-modules" />
import type { Serve } from 'bun'
import { promisify } from 'node:util'
import { gzip as gzipAsync } from 'node:zlib'
import { findSecurityHeaders, publicFileHeaders } from './csp'

// The server bundle (entry: `virtual:solid-ssr-handler`) only exists after `vite build`,
// so it is imported through a non-literal specifier and typed from the plugin's declarations.
const { handleRequest } = (await import(
  new URL('./dist/server/server.js', import.meta.url).href
)) as typeof import('virtual:solid-ssr-handler')

const MIME: Partial<Record<string, string>> = {
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  // Without it, the browser can't compile a module while it downloads, such as Ruff's 10 MB.
  '.wasm': 'application/wasm',
}

// Compressed here once per file, rather than by nginx on every request: Ruff's module takes a second.
// nginx passes on a response that is already compressed.
const compressible = new Set(['.js', '.css', '.txt', '.json', '.svg', '.wasm', '.ttf'])
const compress = promisify(gzipAsync)
const gzipped = new Map<string, Promise<Uint8Array<ArrayBuffer>>>()
const gzip = (path: string, file: Bun.BunFile) => {
  let compressed = gzipped.get(path)
  if (!compressed) {
    compressed = file
      .bytes()
      .then((bytes) => compress(bytes, { level: 9 }))
      .then((gzipped) => new Uint8Array(gzipped))
    gzipped.set(path, compressed)
  }
  return compressed
}

// The deployment renders the build's videos into this volume (docker-compose.yaml), named after what produces them.
const videoFolder = process.env.VIDEO_FOLDER ?? '/videos'
const videoPath = /^\/videos\/([0-9a-f]{16}\.(mp4|vtt))$/
const videoTypes: Partial<Record<string, string>> = {
  mp4: 'video/mp4',
  vtt: 'text/vtt; charset=utf-8',
}

async function respond(request: Request) {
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
      const type = MIME[ext] ?? 'application/octet-stream'
      if (!compressible.has(ext))
        return new Response(file, { headers: { 'Content-Type': type, ...publicFileHeaders } })
      const headers = { 'Content-Type': type, Vary: 'Accept-Encoding', ...publicFileHeaders }
      if (!/\bgzip\b/.test(request.headers.get('Accept-Encoding') ?? ''))
        return new Response(file, { headers })
      return new Response(await gzip(path, file), {
        headers: { ...headers, 'Content-Encoding': 'gzip' },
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
}

export default {
  async fetch(request) {
    let response = await respond(request)
    // The headers of some responses, such as a redirection, can't be changed.
    // Others are kept: Bun answers the ranges asked of a file only from the response made with it.
    try {
      response.headers.set('X-Content-Type-Options', 'nosniff')
    } catch {
      response = new Response(response.body, response)
    }
    // Solid preloads every asset of the entry in a Link header as well as in the page's head:
    // past 4 KB of headers, nginx's proxy_buffer_size, nginx answers 502 (PR #227's deploy).
    response.headers.delete('Link')
    const path = new URL(request.url).pathname
    for (const [name, value] of Object.entries(findSecurityHeaders(path)))
      response.headers.set(name, value)
    return response
  },
} satisfies Serve.Options<undefined>
