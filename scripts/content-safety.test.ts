import { describe, expect, test } from 'bun:test'
import { isApproved, listSafetyIssues, type Review } from './content-safety'

const page = 'content/MA1M/limits/index.mdx'
const exercises = 'content/MA1M/limits/_limits.tsx'

const listMessages = async (file: string, text: string) =>
  (await listSafetyIssues(file, text)).map(({ message }) => message)

describe('the check lets through', () => {
  test('a page with its exercises, formulas, code and a deck', async () => {
    const text = [
      '---\ntitle: Limites\n---\n',
      "import { tex } from '@learning/core'",
      "import answers from '../documents/answers.pdf?url'",
      "import { Practice } from './_limits'\n",
      '# Limites\n',
      'Soit $\\frac{a}{b}$ et {tex`\\frac{a}{b}`}, [le corrigé](/doc/setup).\n',
      '```python run\nimport os\nprint(eval("1"))\n```\n',
      '::::div[grid gap-8]\n\n<Practice id="limits" />\n\n::::\n',
    ].join('\n')
    expect(await listMessages(page, text)).toEqual([])
  })

  test('a sequence of the components every page has without importing them', async () => {
    const text = [
      '---\ntitle: Limites\n---\n',
      "import { Factor } from '@learning/exercises/math/algebra/Factor'\n",
      '<Sequence id="limits">',
      '  <Factor expr="x^2 - 1" />',
      '  <MultipleChoice choices={{ a: <>Oui</>, b: <>Non</> }} answer="a" />',
      '  <PythonCode prompt={<p>Affichez 42.</p>} />',
      '</Sequence>\n',
      '<Figure />',
    ].join('\n')
    expect(await listMessages(page, text)).toEqual([])
  })

  test('exercises with state, timers and classes of their own', async () => {
    const text = `
      import { createStep, tex } from '@learning/core'
      import { Simple } from '@learning/exercises/math/Simple'
      import { range } from 'es-toolkit'
      import { createSignal, type Component } from 'solid-js'
      import type { JSX } from '@solidjs/web'
      import * as v from 'valibot'
      class Heap { items: number[]; constructor() { this.items = [] } }
      export function Demo(props: { children: JSX.Element }) {
        const [x, setX] = createSignal(0)
        let box: HTMLDivElement | undefined
        setTimeout(() => setX(Math.max(...range(3))), 100)
        return <div ref={box} onClick={() => setX(1)}>{x()}{props.children}</div>
      }`
    expect(await listMessages(exercises, text)).toEqual([])
  })

  test('an exercise written as a .step file', async () => {
    const file = 'content/SA4T/04-graph-exploration/_cycles.step'
    expect(await listMessages(file, await Bun.file(file).text())).toEqual([])
  })

  test('images, documents and tests', async () => {
    expect(await listMessages('content/MA1M/card.jpg', '')).toEqual([])
    expect(await listMessages('content/MA1M/plot.svg', '<svg><path d="M0 0" /></svg>')).toEqual([])
    expect(
      await listMessages('content/MA1M/_x.test.ts', "await import('../../packages/x')"),
    ).toEqual([])
    expect(
      await listMessages('content/MA1M/test.helpers.tsx', "import { mock } from 'bun:test'"),
    ).toEqual([])
  })
})

describe("the check refuses a page's code that", () => {
  test.each([
    ['reads the secrets of the server', 'export const a = process.env.DATABASE_URL'],
    ['reads them through Bun', 'export const a = Bun.env'],
    ['reads them through the global object', "export const a = globalThis['pro' + 'cess']"],
    ['reads them from the build', 'export const a = import.meta.env'],
    ['defines a server function', "export async function f() { 'use server' }"],
    ['makes a file of server functions', "'use server'\nexport async function f() {}"],
    ['sends requests', "export const a = fetch('/api')"],
    ['runs code from text', "export const a = eval('1')"],
    ['makes a function from text', "export const a = new Function('1')"],
    ['finds the maker of functions', "export const a = [].map.constructor('1')"],
    ['names it as text', "export const a = [].map['constructor']('1')"],
    ['gives a timer text to run', "setTimeout('alert(1)', 1)"],
    ['reads the cookies', 'export const a = document.cookie'],
    ['writes raw HTML', 'export const A = () => <div innerHTML="<b>a</b>" />'],
    ['writes raw HTML in an element', 'export const f = (e: HTMLElement) => { e.innerHTML = "" }'],
    ['adds a script', 'export const A = () => <script src="https://example.com/a.js" />'],
    ['embeds another site', 'export const A = () => <iframe src="https://example.com" />'],
    ['runs a script from a link', 'export const A = () => <a href="javascript:alert(1)">a</a>'],
    ['loads a module of Node', "import { readFileSync } from 'node:fs'"],
    ['loads the database', "import { db } from '@learning/db'"],
    ['loads a module as it runs', "export const a = import('node:fs')"],
    ['loads a module with require', "export const a = require('node:fs')"],
    ['gives on a module of Node', "export * from 'node:fs'"],
    ['loads a file of a package', "import { a } from '../../../packages/core/src/roles'"],
    ['loads another course', "import { a } from '../../MN1M/_graphs'"],
    ['loads a test, which is not checked', "import { a } from './_limits.test'"],
    ['loads what tests share', "import { a } from './test.helpers'"],
    ['reads the request', "import { getRequestEvent } from '@solidjs/web'"],
    ['reads it from all of the module', "import * as web from '@solidjs/web'"],
    ['changes the list of pages', "import { registerPages } from '@learning/core'"],
    ['turns the check off', '/* eslint-disable */ /* global process */\nexport const a = process'],
    ["isn't valid", 'export const = 1'],
  ])('%s', async (_, text) => {
    expect(await listMessages(exercises, text)).not.toEqual([])
  })

  test.each([
    ['in an expression', '{process.env.A}'],
    ['in a paragraph', 'La valeur {process.env.A} ici.'],
    ['in an attribute', '<div title={process.env.A}>a</div>'],
    ['in a list', '- un\n- {process.env.A}'],
    ['in a table', '| a |\n| - |\n| {process.env.A} |'],
    ['in a directive', ':::div[flex]\n\n{process.env.A}\n\n:::'],
    ['in a deck', ':::::deck[title="A"]\n\n## B\n\n{process.env.A}\n\n:::::'],
    ['in an export', 'export const a = process.env.A'],
    ['after a comment', '{/* eslint-disable */}\n\n{process.env.A}'],
    ['in a formula', '{tex`${process.env.A}`}'],
  ])('reads the secrets %s of an MDX page', async (_, text) => {
    expect(await listMessages(page, `# A\n\n${text}\n`)).toContain(
      'uses process, which courses have no use for',
    )
  })

  test('runs a script from a Markdown link', async () => {
    expect(await listMessages(page, '[a](javascript:alert(1))')).toHaveLength(1)
  })
})

test('the check refuses files that configure tools, and images that run scripts', async () => {
  expect(await listMessages('content/MA1M/.claude/settings.json', '{}')).toHaveLength(1)
  expect(await listMessages('content/MA1M/eslint.config.js', '')).toHaveLength(1)
  expect(await listMessages('content/MA1M/a.svg', '<svg onload="alert(1)" />')).toHaveLength(1)
})

test('an issue gives its line', async () => {
  const [issue] = await listSafetyIssues(exercises, '\n\nexport const a = process.env')
  expect(issue).toMatchObject({ file: exercises, line: 3 })
})

describe('an approval', () => {
  const teachers = { maintainers: ['admin'], courses: { MA1M: ['ruben'] } }
  const review = (login: string, state: string, commit_id = 'new'): Review => ({
    user: { login },
    state,
    commit_id,
  })

  test('from a maintainer lets the commit through, even with a later comment', () => {
    const reviews = [review('admin', 'APPROVED'), review('admin', 'COMMENTED')]
    expect(isApproved(reviews, 'new', teachers)).toBe(true)
  })

  test('from another teacher does not', () => {
    expect(isApproved([review('ruben', 'APPROVED')], 'new', teachers)).toBe(false)
  })

  test('of an earlier commit does not', () => {
    expect(isApproved([review('admin', 'APPROVED', 'old')], 'new', teachers)).toBe(false)
  })

  test('taken back does not', () => {
    const reviews = [review('admin', 'APPROVED'), review('admin', 'CHANGES_REQUESTED')]
    expect(isApproved(reviews, 'new', teachers)).toBe(false)
  })
})

describe('a .step file', () => {
  const step = 'content/MA1M/limits/_limits.step'

  test("is refused at its line in the file when its code does what lessons don't", async () => {
    const text = [
      "import { tex } from '@learning/core'",
      '',
      'helpers',
      'export const a = 1',
      'export const b = process.env.A',
    ].join('\n')
    expect(await listSafetyIssues(step, text)).toEqual([
      { file: step, line: 5, message: 'uses process, which courses have no use for' },
    ])
  })

  test("is refused when it doesn't compile, since the site couldn't run it", async () => {
    expect(await listMessages(step, 'step A\n  bogus')).toEqual([
      expect.stringContaining("doesn't compile"),
    ])
  })
})

describe("a page's step blocks", () => {
  const page = 'content/MA1M/limits/index.mdx'

  // Their free names read the exercise's data and answers: what lessons don't use reaches them through the page's imports.
  test('are refused at the line of what the page imports for them, reported once', async () => {
    const text = [
      "import { env } from 'node:process'",
      '',
      '```step A',
      'prompt',
      '  Combien',
      'grade attempt.isEqual(env.A)',
      '```',
    ].join('\n')
    expect(await listSafetyIssues(page, text)).toEqual([
      {
        file: page,
        line: 1,
        message: "imports node:process, which isn't among the packages courses use",
      },
    ])
  })

  test("are refused when they don't compile, since the site couldn't run them", async () => {
    expect(await listMessages(page, '```step A\nbogus\n```\n')).toEqual([
      expect.stringContaining("doesn't compile"),
    ])
  })
})
