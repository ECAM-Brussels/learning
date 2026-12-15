import { createReadStream, existsSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { runnerImport, type Plugin, type ViteDevServer } from 'vite'
import type { video as buildVideo } from './build'
import type { Plan } from './plan'
import { describeVideo, renderVideo, videoFolder } from './render'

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
 * Replaces an imported `.video.ts` script with the addresses of its video and captions.
 * In development, it renders each video as soon as a page imports it, one at a time,
 * and serves them under `/videos/`.
 * A build lists them in the server's `videos.json`, which the deployment renders, and `server.ts` serves.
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
      rendering = queue.then(() => renderVideo(plan, folder))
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
    // The deployment renders the videos that this list names and its folder hasn't yet (docker-compose.yaml).
    generateBundle() {
      if (this.environment.config.consumer !== 'server') return
      const videos = [...plans.values()].map(describeVideo)
      this.emitFile({ type: 'asset', fileName: 'videos.json', source: JSON.stringify(videos) })
    },
    transform: {
      filter: { id: /\.video\.ts$/ },
      async handler(_, file) {
        // The script runs here, in Node, which names its video; the browser gets only the addresses.
        const { module, dependencies } = await runnerImport<{
          default?: ReturnType<typeof buildVideo>
        }>(file, { root: this.environment.config.root, logLevel: 'error' })
        for (const dependency of dependencies) this.addWatchFile(dependency)
        if (!module.default?.plan) this.error(`${file} has no video as its default export`)
        const { plan, id, ...addresses } = module.default
        plans.set(id, plan)
        if (server) void render(id)
        return { code: `export default ${JSON.stringify(addresses)}`, map: null }
      },
    },
  }
}
