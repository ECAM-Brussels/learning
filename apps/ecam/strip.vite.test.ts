import { beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'

// Through the site's own plugins, in the order they run: a unit test of `stripForBrowser`
// passed while Solid's compiler had already turned a page's `solution=` into a getter.
const sources = {
  'page.mdx':
    '---\ntitle: Test\n---\n\n<Sequence id="s">\n  <Factor expr="x^2 - 1" solution={{ attempt: \'secret-answer\' }} />\n</Sequence>\n',
  '_exercises.tsx':
    'export const F = () => <Factor expr="x^2 - 1" solution={{ attempt: \'secret-answer\' }} />\n',
  // The exercises a page's blocks write, which the page imports from itself.
  'blocks.mdx?step': [
    "import { PythonCode } from '@learning/exercises/python/Code'",
    '',
    '```exercise ZeroToTen from PythonCode',
    'prompt',
    '  Créez `x`.',
    'solution',
    "  x = 'secret-answer'",
    '```',
    '',
  ].join('\n'),
  // A step whose tests try right and wrong answers.
  'Power.step': [
    "import { PythonCode } from '@learning/exercises/python/Code'",
    '',
    'step Power from PythonCode',
    '  data { base: number }',
    '  prompt',
    '    Calculez le cube de #base.',
    '  check Le cube',
    '    shows base ** 3',
    '  exampleData { base: 4 }',
    "  accept 'secret-answer'",
    '',
  ].join('\n'),
}
let built: Record<keyof typeof sources, { client: string; server: string }>

beforeAll(async () => {
  const process = Bun.spawn(
    ['bun', join(import.meta.dir, 'strip.transform.ts'), JSON.stringify(sources)],
    {
      stderr: 'inherit',
    },
  )
  const output = await new Response(process.stdout).text()
  built = JSON.parse(output.slice(output.indexOf('{"'))) as typeof built
}, 120_000)

describe('a model answer', () => {
  test("written in a page's JSX reaches the server, never the browser", () => {
    expect(built['page.mdx'].client).toContain('x^2 - 1')
    expect(built['page.mdx'].client).not.toContain('secret-answer')
    expect(built['page.mdx'].server).toContain('secret-answer')
  })

  test("written in a page's `_` file never reaches the browser", () => {
    expect(built['_exercises.tsx'].client).toContain('x^2 - 1')
    expect(built['_exercises.tsx'].client).not.toContain('secret-answer')
  })

  test("written in a page's exercise block never reaches the browser", () => {
    expect(built['blocks.mdx?step'].client).toContain('ZeroToTen')
    expect(built['blocks.mdx?step'].client).not.toContain('secret-answer')
    expect(built['blocks.mdx?step'].server).toContain('secret-answer')
  })

  test('among the examples of a step never reaches the browser', () => {
    expect(built['Power.step'].client).toContain('Calculez le cube de')
    expect(built['Power.step'].client).not.toContain('secret-answer')
  })
})
