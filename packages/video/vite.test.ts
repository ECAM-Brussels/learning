import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import { identifyVideo, parseScript } from './index'
import { video } from './vite'

const script = 'write x^2\nsay Voici x carré.\n'
const folder = mkdtempSync(join(tmpdir(), 'videos-'))
let server: ViteDevServer
let address: string

beforeAll(async () => {
  writeFileSync(join(folder, 'squares.video'), script)
  writeFileSync(join(folder, 'broken.video'), 'write x\nhighlight y\nsay Voici.\n')
  // Rendered already, so that the server serves it rather than renders it.
  const id = identifyVideo(parseScript(script))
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
  test('compiles a script to the addresses of its video and captions', async () => {
    const { default: squares } = (await server.ssrLoadModule('/squares.video')) as {
      default: { src: string; captions: string }
    }
    const id = identifyVideo(parseScript(script))
    expect(squares).toEqual({ src: `/videos/${id}.mp4`, captions: `/videos/${id}.vtt` })
  })

  test('reports a mistake in a script at its line', async () => {
    await expect(server.ssrLoadModule('/broken.video')).rejects.toThrow(
      'line 2: y is not part of the formula shown, x',
    )
  })

  test('serves a video, and the range of it that a player asks for', async () => {
    const { default: squares } = (await server.ssrLoadModule('/squares.video')) as {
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
})
