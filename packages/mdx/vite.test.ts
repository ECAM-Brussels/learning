import { afterAll, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { deckAnnotators } from './brackets'
import { mdx } from './vite'

const root = await mkdtemp(join(tmpdir(), 'mdx-vite-'))
afterAll(() => rm(root, { recursive: true, force: true }))

test('gives the source of a page imported with ?raw, as the server reads annotators from it', async () => {
  const page = ':::::deck[title="Dérivées" annotators="prof@ecam.be"]\n\n# Slide\n\n:::::\n'
  await writeFile(join(root, 'page.mdx'), page)
  await writeFile(
    join(root, 'sources.ts'),
    // As apps/ecam's middleware gives them to registerPageSources.
    "export default import.meta.glob('./*.mdx', { query: '?raw', import: 'default' })",
  )
  const server = await createServer({
    root,
    configFile: false,
    cacheDir: join(root, '.vite'),
    logLevel: 'silent',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    plugins: [mdx()],
  })
  try {
    const { default: sources } = (await server.ssrLoadModule('/sources.ts')) as {
      default: Record<string, () => Promise<string>>
    }
    const source = await sources['./page.mdx']!()
    expect(source).toBe(page)
    expect(deckAnnotators(source).decks.get('')).toEqual(['prof@ecam.be'])
  } finally {
    await server.close()
  }
})

test('still compiles a page imported without ?raw', async () => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  expect((await transform('# Slide\n', '/routes/page.mdx')).code).toContain('MDXContent')
})
