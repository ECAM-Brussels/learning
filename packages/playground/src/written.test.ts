import { describe, expect, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { compileOnServer } from './parse.testing'
import { readWrittenPage } from './written'

const read = (source: string) => readWrittenPage(source, compileOnServer(source))

describe('a page that a reader writes for an exercise', () => {
  const page = read(dedent /* mdx */ `
    # Les polynômes

    ## Le discriminant

    :::definition[Discriminant]
    Le nombre $b^2 - 4ac$ du polynôme.
    :::

    <Factor id="trinome" expr="x^2 - 9" />
  `)

  test('shows its boxes, with their type, title and text', () => {
    expect(page.boxes()).toEqual([
      { type: 'definition', title: 'Discriminant', text: 'Le nombre du polynôme.' },
    ])
    expect(page.boxes('remark')).toEqual([])
  })

  test('shows its headings by level', () => {
    expect(page.headings(1)).toEqual(['Les polynômes'])
    expect(page.headings(2)).toEqual(['Le discriminant'])
  })

  test('shows the exercises it writes, with their data as written', () => {
    expect(page.components('Factor')).toEqual([
      { name: 'Factor', attributes: { id: 'trinome', expr: 'x^2 - 9' }, text: '' },
    ])
  })

  test('has no error', () => {
    expect(page.issues.filter((issue) => issue.severity === 'error')).toEqual([])
  })
})

test('a step block whose path never ends is an error of the page', () => {
  const page = read(
    '```step Sine\nprompt\n  Dérive $\\sin(3x)$.\ngrade attempt.isEqual($3\\cos(3x)$)\nfeedback\n  if [inside] attempt.isEqual($\\cos(3x)$)\n    example { attempt: $\\cos(3x)$ }\n    go back\n```\n',
  )
  expect(page.components('Sine')).toHaveLength(1)
  expect(
    page.issues.some((issue) => issue.severity === 'error' && issue.message.includes('go back')),
  ).toBe(true)
})

test('a page shows the code of its blocks, by language', () => {
  const page = read('```step Sine\nprompt\n  Dérive.\n```\n\n```python\nprint(1)\n```\n')
  expect(page.fences('step')).toEqual([{ info: 'Sine', code: 'prompt\n  Dérive.' }])
  expect(page.fences('python')).toEqual([{ info: '', code: 'print(1)' }])
})

test('a page whose preview fails has the error it shows', () => {
  const page = read(dedent /* mdx */ `
    import { PythonCode } from '@learning/exercises/python/Code'

    # Un exercice
  `)
  expect(page.issues).toHaveLength(1)
  expect(page.issues[0]?.message).toContain(
    "Le bac à sable n'a pas @learning/exercises/python/Code",
  )
})
