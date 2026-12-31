import { describe, expect, test } from 'bun:test'
import { readStaticTex } from './config'
import { renderLatex } from './katex.ts'
import { compile, named } from './render.testing'

describe('formulas rendered as the page is built', () => {
  test('a tex template without values is displayed as tex displays it', () => {
    expect(readStaticTex('tex`3{,}14`')).toEqual({ latex: '3{,}14', displayMode: false })
    expect(readStaticTex(' tex`\\frac{a}{b}` ')).toEqual({
      latex: '\\frac{a}{b}',
      displayMode: false,
    })
    expect(readStaticTex('tex.display`x^2`')).toEqual({ latex: 'x^2', displayMode: true })
    expect(readStaticTex('tex`a \\\\\nb`')).toEqual({ latex: 'a \\\\\nb', displayMode: true })
    expect(readStaticTex('tex.inline`a`')).toEqual({ latex: 'a', displayMode: false })
    expect(readStaticTex('tex.inline`a +\nb`')).toEqual({ latex: 'a +\nb', displayMode: false })
    expect(readStaticTex('tex`\\$5`')).toEqual({ latex: '\\$5', displayMode: false })
  })

  test('a template with values waits for the browser, which computes them', () => {
    expect(readStaticTex('tex`f(x) = ${f}`')).toBeUndefined()
    expect(readStaticTex('tex.steps(lines)')).toBeUndefined()
    expect(readStaticTex('tex`a` + tex`b`')).toBeUndefined()
    expect(readStaticTex('other`x`')).toBeUndefined()
  })
})

const components = {
  Code: named('Code'),
  Formula: named('Formula'),
  Highlight: named('Highlight'),
  Playground: named('Playground'),
  Steps: named('Steps'),
}
const page = (source: string) => compile(source, components).tree

describe('what a teacher writes becomes', () => {
  test('a box, titled by its brackets', () => {
    expect(page(':::example[Une dérivée]\nLe texte\n:::')).toEqual({
      type: 'div',
      'data-type': 'example',
      'data-label': 'Une dérivée',
      children: { type: 'p', children: 'Le texte' },
    })
  })

  test('a div with the classes of its brackets, colons and escapes included', () => {
    expect(page(':::div[gap-8 lg:grid [&\\_p]:mt-2]\nA\n:::')).toMatchObject({
      type: 'div',
      class: 'gap-8 lg:grid [&_p]:mt-2',
    })
  })

  test('steps, one section for each item of the numbered list', () => {
    expect(page(':::steps\n1. Un\n2. Deux\n:::')).toMatchObject({
      type: 'div',
      'data-type': 'steps',
      children: {
        type: 'Steps',
        children: [
          { type: 'section', children: { type: 'p', children: 'Un' } },
          { type: 'section', children: { type: 'p', children: 'Deux' } },
        ],
      },
    })
  })

  test('an editor for a block that runs, highlighted code for one that does not', () => {
    expect(page('```python run math\nprint(1)\n```')).toMatchObject({
      type: 'Code',
      lang: 'python',
      children: 'print(1)',
      run: true,
      math: true,
    })
    expect(page('```python\nprint(1)\n```')).toEqual({
      type: 'Highlight',
      lang: 'python',
      code: 'print(1)',
    })
    expect(page('```mdx\n# Titre\n```')).toMatchObject({ type: 'Highlight', lang: 'jsx' })
  })

  test("an exercise for a step block, saved under its id, or in a sequence under the sequence's", () => {
    const blocks = { ...components, Sequence: named('Sequence'), Sine: named('Sine') }
    const shown = (source: string) => compile(source, blocks).tree
    expect(shown('```step Sine\nprompt\n```')).toEqual({ type: 'Sine', id: 'sine' })
    expect(shown('```step Sine id="sinus"\nprompt\n```')).toEqual({
      type: 'Sine',
      id: 'sinus',
    })
    expect(shown('<Sequence id="s">\n\n```step Sine\nprompt\n```\n\n</Sequence>')).toEqual({
      type: 'Sequence',
      id: 's',
      children: { type: 'Sine' },
    })
  })

  test('a sequence for a sequence block, which gives the sequence its id itself', () => {
    const blocks = { ...components, CalculsSequence: named('CalculsSequence') }
    const shown = (source: string) => compile(source, blocks).tree
    expect(shown('```sequence calculs\nCalculator\n  prompt $1+1$\n```')).toEqual({
      type: 'CalculsSequence',
    })
  })

  test('a playground for an MDX block marked playground, whose page shows beside it', () => {
    expect(page('```mdx playground\n# Titre\n```')).toEqual({
      type: 'Playground',
      code: '# Titre',
    })
  })

  test('each computed formula of a paragraph, though they hold dollars', () => {
    const source =
      "export const tex = (strings, ...values) => `[${String.raw(strings, ...values)}]`\n\nDe $x$, {tex`f' = ${1 + 1}`},\net {tex`f'' = ${2 + 2}`}."
    expect(JSON.stringify(page(source))).toContain("[f'' = 4]")
  })

  test('formulas, rendered as the page is built', () => {
    expect(page('$x^2$')).toEqual({
      type: 'p',
      children: { type: 'Formula', html: renderLatex('x^2') },
    })
    expect(page('$$\nx^2\n$$')).toEqual({ type: 'Formula', html: renderLatex('x^2', true) })
  })
})
