import { transformAsync, transformRefreshAsync } from '@solidjs/compiler'
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { deckTeachers } from './teachers'
import { mdx } from './vite'

const root = await mkdtemp(join(tmpdir(), 'mdx-vite-'))
afterAll(() => rm(root, { recursive: true, force: true }))

test('gives the source of a page imported with ?raw, as the server reads teachers from it', async () => {
  const page = ':::::deck[title="Dérivées" teachers="prof@ecam.be"]\n\n# Slide\n\n:::::\n'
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
    expect(deckTeachers(source).decks.get('')).toEqual(['prof@ecam.be'])
  } finally {
    await server.close()
  }
})

test.each([
  ['serve', true],
  ['build', false],
] as const)(
  "marks each block with its line for VS Code's preview when the command is %s: %p",
  async (command, marked) => {
    const plugin = mdx()
    const resolve = plugin.configResolved as (config: object) => void
    resolve({ command, root, build: {}, plugins: [], env: {} })
    const transform = plugin.transform as (code: string, id: string) => Promise<{ code: string }>
    const { code } = await transform('# Title\n\nSome text\n', '/routes/page.mdx')
    expect(code.includes('data-line="3"')).toBe(marked)
  },
)

test('still compiles a page imported without ?raw', async () => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  expect((await transform('# Slide\n', '/routes/page.mdx')).code).toContain('MDXContent')
})

test.each([
  ['with a frontmatter', '---\ntitle: Page\n---\n\n'],
  ['without one', ''],
])('hot-reloads the text of a page %s', async (_, header) => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  const { code } = await transform(`${header}# Title\n\nSome text\n`, '/routes/page.mdx')
  const solid = await transformAsync(code, { filename: 'page.mdx.jsx', generate: 'dom', dev: true })
  const refreshed = await transformRefreshAsync(solid.code, {
    filename: 'page.mdx.jsx',
    bundler: 'vite',
  })
  // A component holding the text is registered, so that its signature changes with the text.
  const registered = [
    ...refreshed.code.matchAll(/\$\$component\(\w+, "(\w+)", (function [\s\S]*?)\n\}, \{/g),
  ]
  expect(
    registered.filter(([, , body]) => body!.includes('Some text')).map(([, name]) => name),
  ).toEqual(['MDXBody'])
})

test('renders every tag a page writes, in Markdown or as JSX, as a component Solid can call', async () => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  const page =
    '~~barré~~ et une note[^1]\n\n<details>\n<summary>Voir</summary>\n</details>\n\n[^1]: La note.\n'
  const { code } = await transform(page, '/routes/page.mdx')
  const tags = /_components = Object\.assign\(_intrinsic\(\{([^}]*)\}\)/.exec(code)?.[1]
  for (const tag of ['del', 'sup', 'details', 'summary', 'p'])
    expect(tags).toContain(`${tag}: "${tag}"`)
  expect(code).toContain("import { intrinsic as _intrinsic } from '@learning/mdx'")
})

describe('what the site would ignore or refuse in a page', () => {
  const page = 'Avant\n\n:::exemple\nUn texte\n:::\n'

  test('is a warning, with its page and line, and the page still shows', async () => {
    const plugin = mdx()
    const warnings: string[] = []
    const transform = plugin.transform as (code: string, id: string) => Promise<{ code: string }>
    const { code } = await transform.call(
      { warn: (w: string) => warnings.push(w) },
      page,
      '/routes/page.mdx',
    )
    expect(code).toContain('Un texte')
    expect(warnings).toEqual([
      expect.stringContaining('/routes/page.mdx:3: `:::exemple`') as unknown as string,
    ])
  })
})

describe('frontmatter', () => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>

  test("becomes the page's defineMeta", async () => {
    const page =
      "---\ntitle: 'Séance 3: Dérivées'\nrelease: 2026-10-16 07:00\ntoc: false\n---\n\n# Title\n"
    const { code } = await transform(page, '/routes/page.mdx')
    expect(code).toContain('import { defineMeta as _defineMeta } from "@learning/components"')
    expect(code).toContain('const MDXLayout = _defineMeta({')
    expect(code).toContain('"title": "Séance 3: Dérivées"')
    expect(code).toContain('"release": "2026-10-16 07:00"')
  })

  test('leaves alone an `export default` shown as code', async () => {
    const page = '---\ntitle: Page\n---\n\n```tsx\nexport default function Layout() {}\n```\n'
    expect((await transform(page, '/routes/page.mdx')).code).toContain('_defineMeta(')
  })

  test('refuses an invalid one, naming the key', async () => {
    await expect(
      transform('---\ntitle: Page\ncoach: bob\n---\n\n# Title\n', '/routes/page.mdx'),
    ).rejects.toThrow('`coach` is one of')
    await expect(transform('---\ntitel: Page\n---\n', '/routes/page.mdx')).rejects.toThrow(
      'Unknown key `titel`',
    )
  })

  test('refuses a page that also exports a layout', async () => {
    const page = '---\ntitle: Page\n---\n\nexport default function Layout() {}\n\n# Title\n'
    await expect(transform(page, '/routes/page.mdx')).rejects.toThrow('multiple layouts')
  })
})

test('runs a fence with a framework, mounting App or its root, and only highlights the others', async () => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  const page = [
    '```tsx framework="react" root="Counter"',
    'function Counter() {}',
    '```',
    '',
    '```jsx framework="solid"',
    'function App() {}',
    '```',
    '',
    '```tsx',
    'const plain = 1',
    '```',
  ].join('\n')
  const { code } = await transform(page, '/routes/page.mdx')
  expect(code).toMatch(/lang=\{"tsx"\}[^>]*framework=\{"react"\} root=\{"Counter"\}/)
  expect(code).toMatch(/lang=\{"jsx"\}[^>]*framework=\{"solid"\}/)
  expect(code).toContain('const plain = 1')
  expect(code.match(/framework=/g)).toHaveLength(2)
})

test('puts the output beside the editor for a fence marked side, in Python as in JavaScript', async () => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  const page = [
    '```tsx framework="react" side',
    'function App() {}',
    '```',
    '',
    '```python run side',
    'print(1)',
    '```',
    '',
    '```python run root="inside"',
    'print(2)',
    '```',
  ].join('\n')
  const { code } = await transform(page, '/routes/page.mdx')
  expect(code.match(/layout=\{"side"\}/g)).toHaveLength(2)
})

test('runs the lines after #| hidden in a Python fence without showing them', async () => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  const page = [
    '```python run math',
    'def f(a):',
    '    print(a)',
    '#| hidden',
    'interact(f, a=(0, 3))',
    '```',
  ].join('\n')
  const { code } = await transform(page, '/routes/page.mdx')
  expect(code).toContain('children={"def f(a):\\n    print(a)"}')
  expect(code).toContain('hidden={"interact(f, a=(0, 3))"}')
})

test('shows each step block of a page as an exercise, saved under its name in kebab case, and only shows a step example', async () => {
  const page = [
    '# Dérivées',
    '',
    '```step SineDerivative',
    'prompt',
    '  Dérive $\\sin(3x)$.',
    '```',
    '',
    '```step example',
    'step Shown',
    '```',
  ].join('\n')
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  const { code } = await transform(page, '/content/A/page.mdx')
  expect(code).toContain('import { SineDerivative } from "./page.mdx?step"')
  expect(code).toContain('<SineDerivative id={"sine-derivative"} />')
  expect(code).not.toContain('import { Shown')
})

test('gives a sequence the step blocks written in it as its exercises, beside imported ones', async () => {
  const page = [
    "import { Factor } from '@learning/exercises/math/algebra/Factor'",
    '',
    '<Sequence id="derivees">',
    '',
    '```step SineDerivative',
    'prompt',
    '  Dérive $\\sin(3x)$.',
    '```',
    '',
    '<Factor expr="x^2 - 9" />',
    '',
    '</Sequence>',
  ].join('\n')
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  const { code } = await transform(page, '/content/A/page.mdx')
  expect(code).toMatch(
    /<Sequence id="derivees"><SineDerivative[^>]*\/><Factor expr="x\^2 - 9" \/><\/Sequence>/,
  )
})
