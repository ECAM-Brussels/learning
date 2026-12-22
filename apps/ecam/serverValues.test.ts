import { describe, expect, test } from 'bun:test'
import { transformServerValues } from './serverValues'

const page = `
import { server$ } from '@learning/core'
import { MultipleChoice } from '@learning/exercises'
export const Capital = () => (
  <MultipleChoice
    id="capitale"
    prompt={<p>Quelle est la capitale de la Belgique ?</p>}
    choices={{ bruxelles: 'Bruxelles', anvers: 'Anvers', liege: 'Liège' }}
    answer={server$('bruxelles')}
  />
)
`

/** What the browser's build keeps of the page: Solid's compiler empties the server function's body there. */
const browserPart = (code: string) => code.replace(/grader=\{async \(request\) => \{[^}]*\}\}/, '')

describe('a page that keeps an answer on the server', () => {
  const built = transformServerValues(page, '/repo/content/MA1M/_capital.tsx')!

  test("the browser's part names neither the right choice nor its key", () => {
    expect(browserPart(built)).not.toContain('bruxelles')
    expect(browserPart(built)).toContain('server$.redacted("")')
    // The choices are still shown: only their keys change.
    expect(browserPart(built)).toContain("'Bruxelles'")
  })

  test('the choices are in an order that follows what they show, not the order they were written in', () => {
    const keys = [...built.matchAll(/(c[0-9a-f]{8}): '/g)].map((match) => match[1]!)
    expect(keys).toHaveLength(3)
    expect(keys).toEqual([...keys].sort())
  })

  test('a server function grades with the answer, renamed as the choices are, for this exercise only', () => {
    const grader =
      /grader=\{async \(request\) => \{ 'use server'; return __gradeRequest\(MultipleChoice, request, (.*?), (.*?)\) \}\}/.exec(
        built,
      )
    expect(grader).not.toBeNull()
    const { answer } = JSON.parse(grader![1]!) as { answer: string }
    expect(built).toContain(`${answer}: 'Bruxelles'`)
    expect(grader![2]).toBe('{ sequenceId: "capitale" }')
  })

  test('the same page builds the same names, so that saved answers keep their meaning', () => {
    expect(transformServerValues(page, '/repo/content/MA1M/_capital.tsx')).toBe(built)
  })
})

test("a question's render, drawn on the server, moves into a server function", () => {
  const bank = `
import { defineQuestion, server$ } from '@learning/core'
import { MultipleChoice } from '@learning/exercises'
export const powerRule = defineQuestion('MA1M/power-rule', {
  skill: 'analysis/derivatives',
  step: MultipleChoice,
  generate: (random) => ({ a: random.int(2, 9), n: random.int(3, 7) }),
  render: server$(({ a, n }) => ({ prompt: 'Dérivez', choices: { right: 'x', wrong: 'y' }, answer: 'right' })),
})
`
  const built = transformServerValues(bank, '/repo/content/MA1M/_bank.tsx')!
  expect(built).toContain(
    `render: server$.remote(async (request) => { 'use server'; return __serveQuestion(MultipleChoice, "MA1M/power-rule", ({ a, n }) => ({ prompt: 'Dérivez', choices: { right: 'x', wrong: 'y' }, answer: 'right' }), request) })`,
  )
})

describe('what the build refuses', () => {
  test('a value server$ would have to look up, which would reach the browser', () => {
    const code = `const right = 'b'\nexport const Q = () => <MultipleChoice id="q" choices={{ a: 1, b: 2 }} answer={server$(right)} />`
    expect(() => transformServerValues(code, '/repo/content/x/_q.tsx')).toThrow('written in place')
  })

  test("a course's own server function", () => {
    const code = `export const f = async () => { 'use server'; return 1 }`
    expect(() => transformServerValues(code, '/repo/content/x/_f.tsx')).toThrow(
      'no server function',
    )
  })

  test('server$ anywhere else', () => {
    expect(() => transformServerValues(`const x = server$(1)`, '/repo/content/x/_x.ts')).toThrow(
      'server$ marks',
    )
  })

  test('server$ in MDX, where the value would stay in the browser', () => {
    expect(() =>
      transformServerValues(
        `<MultipleChoice answer={server$('a')} />`,
        '/repo/content/x/index.mdx',
      ),
    ).toThrow('_ file')
  })
})
