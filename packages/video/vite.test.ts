import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, createServer, type ViteDevServer } from 'vite'
import { video } from './vite'

const entry = join(import.meta.dir, 'index.ts')
const script = (body: string) =>
  `import { video } from '${entry}'\nexport default video('', (v) => {\n${body}\n})\n`
const folder = mkdtempSync(join(tmpdir(), 'videos-'))
let id: string
let server: ViteDevServer
let address: string

beforeAll(async () => {
  writeFileSync(join(folder, 'squares.video.ts'), script('v.say`${v.write("x^2")} Voici x carré.`'))
  writeFileSync(
    join(folder, 'broken.video.ts'),
    script('v.say`${v.write("x")}${v.highlight("y")} Voici.`'),
  )
  // Rendered already, so that the server serves it rather than renders it.
  ;({ id } = (
    (await import(join(folder, 'squares.video.ts'))) as { default: { id: string } }
  ).default)
  writeFileSync(join(folder, `${id}.mp4`), '0123456789')
  writeFileSync(join(folder, `${id}.vtt`), 'WEBVTT\n')
  server = await createServer({
    root: folder,
    configFile: false,
    cacheDir: join(folder, '.vite'),
    logLevel: 'silent',
    plugins: [video({ folder })],
    server: { port: 0, ws: false },
  })
  await server.listen()
  const { port } = server.httpServer!.address() as { port: number }
  address = `http://localhost:${port}`
})

afterAll(async () => {
  await server.close()
  rmSync(folder, { recursive: true, force: true })
})

describe('video', () => {
  test('replaces a script with the addresses of its video and captions, for the browser', async () => {
    const { default: squares } = (await server.ssrLoadModule('/squares.video.ts')) as {
      default: object
    }
    expect(squares).toEqual({ src: `/videos/${id}.mp4`, captions: `/videos/${id}.vtt` })
  })

  test('reports a mistake in a script', async () => {
    await expect(server.ssrLoadModule('/broken.video.ts')).rejects.toThrow(
      "y isn't part of the formula shown, x",
    )
  })

  test('serves a video, and the range of it that a player asks for', async () => {
    const { default: squares } = (await server.ssrLoadModule('/squares.video.ts')) as {
      default: { src: string }
    }
    const whole = await fetch(address + squares.src)
    expect(whole.headers.get('content-type')).toBe('video/mp4')
    expect(await whole.text()).toBe('0123456789')
    const part = await fetch(address + squares.src, { headers: { range: 'bytes=2-4' } })
    expect(part.status).toBe(206)
    expect(part.headers.get('content-range')).toBe('bytes 2-4/10')
    expect(await part.text()).toBe('234')
  })

  test('refuses a video that no page imports', async () => {
    expect((await fetch(`${address}/videos/0123456789abcdef.mp4`)).status).toBe(404)
  })

  test('lists in a server build the videos it imports, for the deployment to render', async () => {
    writeFileSync(join(folder, 'entry.ts'), "export { default } from './squares.video'\n")
    await build({
      root: folder,
      configFile: false,
      cacheDir: join(folder, '.vite'),
      logLevel: 'silent',
      plugins: [video({ folder })],
      build: { ssr: 'entry.ts', outDir: join(folder, 'dist') },
    })
    const videos = JSON.parse(readFileSync(join(folder, 'dist', 'videos.json'), 'utf8')) as {
      plan: { steps: unknown[] }
    }[]
    expect(videos.map(({ plan, ...video }) => [video, plan.steps.length])).toEqual([
      [{ id, voice: 'piper:fr_FR-siwis-medium', quality: 'medium' }, 1],
    ])
  })
})
