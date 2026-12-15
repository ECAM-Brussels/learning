import { createReadStream, existsSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { Plugin, ViteDevServer } from 'vite'
import {
  identifyVideo,
  locateVideo,
  parseScript,
  renderVideo,
  ScriptError,
  videoFolder,
  type Plan,
} from './index'

const types = { mp4: 'video/mp4', vtt: 'text/vtt; charset=utf-8' }

const readMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Sends a file, or the range of it that a video element asks for to seek. */
function sendFile(request: IncomingMessage, response: ServerResponse, file: string, type: string) {
  const { size } = statSync(file)
  response.setHeader('Content-Type', type)
  response.setHeader('Accept-Ranges', 'bytes')
  response.setHeader('Cache-Control', 'no-cache')
  const [, from = '', to = ''] = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '') ?? []
  if (!from && !to) {
    response.setHeader('Content-Length', size)
    createReadStream(file).pipe(response)
    return
  }
  const start = from ? Number(from) : Math.max(size - Number(to), 0)
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1
  if (start > end) {
    response.statusCode = 416
    response.setHeader('Content-Range', `bytes */${size}`)
    response.end()
    return
  }
  response.statusCode = 206
  response.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
  response.setHeader('Content-Length', end - start + 1)
  createReadStream(file, { start, end }).pipe(response)
}

/**
 * Compiles an imported `.video` script to the addresses of its video and captions,
 * and reports a mistake in it at its line.
 * In development, it renders each video as soon as a page imports it, one at a time,
 * and serves them under `/videos/`.
 * In production, nothing renders or serves them yet: that is to be the deployment's work.
 */
export function video({ folder = videoFolder }: { folder?: string } = {}): Plugin {
  const plans = new Map<string, Plan>()
  const renders = new Map<string, Promise<void>>()
  let queue = Promise.resolve()
  let server: ViteDevServer | undefined

  function render(id: string) {
    const plan = plans.get(id)
    if (!plan) return undefined
    if (existsSync(join(folder, `${id}.mp4`))) return Promise.resolve()
    let rendering = renders.get(id)
    if (!rendering) {
      const started = Date.now()
      rendering = queue.then(() => renderVideo(plan, id, folder))
      // The next render waits for this one, whether it succeeds or fails, which it reports once.
      queue = rendering.then(
        () => {
          const seconds = Math.round((Date.now() - started) / 1000)
          server?.config.logger.info(`video ${id} rendered in ${seconds} s`)
        },
        (error: unknown) => {
          renders.delete(id)
          server?.config.logger.error(readMessage(error))
        },
      )
      renders.set(id, rendering)
    }
    return rendering
  }

  return {
    name: 'learning-video',
    configureServer(devServer) {
      server = devServer
      devServer.middlewares.use('/videos', (request, response, next) => {
        const [, id = '', extension = ''] =
          /^\/([0-9a-f]{16})\.(mp4|vtt)$/.exec(request.url ?? '') ?? []
        if (!id) return next()
        const rendering = render(id)
        if (!rendering) {
          response.statusCode = 404
          response.end(`No page imports the video ${id}`)
          return
        }
        rendering.then(
          () =>
            sendFile(
              request,
              response,
              join(folder, `${id}.${extension}`),
              types[extension as 'mp4' | 'vtt'],
            ),
          (error: unknown) => {
            response.statusCode = 500
            response.end(readMessage(error))
          },
        )
      })
    },
    transform: {
      filter: { id: /\.video(?:\?|$)/ },
      handler(source) {
        let plan: Plan
        try {
          plan = parseScript(source)
        } catch (error) {
          if (error instanceof ScriptError)
            this.error(error.message, { line: error.line, column: 0 })
          throw error
        }
        const id = identifyVideo(plan)
        plans.set(id, plan)
        if (server) void render(id)
        return { code: `export default ${JSON.stringify(locateVideo(id))}`, map: null }
      },
    },
  }
}
