import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseScript, type Plan } from './script'

export { parseScript, ScriptError, type Plan } from './script'

const renderer = fileURLToPath(new URL('renderer', import.meta.url))

/** Where development renders videos, which `/videos/` serves. */
export const videoFolder = fileURLToPath(new URL('../../.cache/videos', import.meta.url))

/** The voice and Manim's quality: the build and the deployment's renders must agree on them. */
function readSettings() {
  return {
    voice: process.env.VIDEO_VOICE ?? 'piper:fr_FR-siwis-medium',
    quality: process.env.VIDEO_QUALITY ?? 'medium',
  }
}

let rendererVersion: string | undefined

/** The renderer's sources and locked dependencies: a change to either renders every video again. */
function readRendererVersion() {
  const hash = createHash('sha256').update(readFileSync(join(renderer, 'uv.lock')))
  const sources = join(renderer, 'narrated')
  for (const file of readdirSync(sources)
    .filter((name) => name.endsWith('.py'))
    .sort()) {
    hash.update(file).update(readFileSync(join(sources, file)))
  }
  return hash.digest('hex')
}

/**
 * A video's name, from what produces it: its plan, the voice, the quality and the renderer.
 * A video whose script changes gets another name, so that browsers may keep each one forever.
 */
export function identifyVideo(plan: Plan) {
  rendererVersion ??= readRendererVersion()
  const inputs = JSON.stringify([plan, readSettings(), rendererVersion])
  return createHash('sha256').update(inputs).digest('hex').slice(0, 16)
}

/** What importing a `.video` file gives: the addresses of the video and of its captions. */
export const locateVideo = (id: string) => ({
  src: `/videos/${id}.mp4`,
  captions: `/videos/${id}.vtt`,
})

/** A `.video` file as a module, for the tests, which import it without Vite. */
export const toVideoModule = (source: string) =>
  `export default ${JSON.stringify(locateVideo(identifyVideo(parseScript(source))))}`

/**
 * Renders a plan to `<folder>/<id>.mp4` and `<id>.vtt`, with the renderer's own environment,
 * never SymAPI's, which the dev container's UV_PROJECT_ENVIRONMENT names.
 */
export function renderVideo(plan: Plan, id: string, folder = videoFolder) {
  mkdirSync(folder, { recursive: true })
  const { voice, quality } = readSettings()
  const child = spawn('uv', ['run', '--frozen', 'python', '-m', 'narrated', join(folder, id)], {
    cwd: renderer,
    env: {
      ...process.env,
      VIDEO_VOICE: voice,
      VIDEO_QUALITY: quality,
      UV_PROJECT_ENVIRONMENT: process.env.VIDEO_VENV ?? join(renderer, '.venv'),
      VIDEO_CACHE: join(folder, 'cache'),
    },
    stdio: ['pipe', 'ignore', 'pipe'],
  })
  let errors = ''
  child.stderr.on('data', (chunk: Buffer) => (errors += chunk.toString()))
  child.stdin.end(JSON.stringify(plan))
  return new Promise<void>((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve()
      else
        reject(
          new Error(
            `Rendering the video ${id} failed:\n${errors.trim().split('\n').slice(-30).join('\n')}`,
          ),
        )
    })
  })
}
