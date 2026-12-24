import { describe, expect, test } from 'bun:test'
import { findFormula, findMathFormulas, findTexTemplates, SUBSTITUTION } from './formulas'

const latex = (formulas: { latex: string; display: boolean }[]) =>
  formulas.map((formula) => [formula.latex, formula.display])

describe("a page's formulas", () => {
  test('are those of its prose, in a line or on lines of their own', () => {
    const page = 'Soit $x^2$ et\n\n$$\n\\frac{1}{2}\n$$\n'
    expect(latex(findMathFormulas(page))).toEqual([
      ['x^2', false],
      ['\\frac{1}{2}', true],
    ])
  })

  test("leave out code, an escaped dollar and the page's frontmatter", () => {
    const page = [
      '---',
      'title: $5',
      '---',
      'Coûte \\$5 et `$a$`.',
      '```python',
      'print("$b$")',
      '```',
      "export const price = '$c$'",
      '',
      'Enfin $d$.',
    ].join('\n')
    expect(latex(findMathFormulas(page))).toEqual([['d', false]])
  })

  test('end an inline formula with its paragraph when it has no closing dollar', () => {
    expect(findMathFormulas('Coûte 5 $\n\nSoit $x$.')).toHaveLength(1)
  })
})

describe('tex templates', () => {
  test('show their substitutions as boxes', () => {
    expect(latex(findTexTemplates('const f = tex`\\frac{${a + 1}}{2}`'))).toEqual([
      [`\\frac{${SUBSTITUTION}}{2}`, false],
    ])
  })

  test('are displayed as the page displays them', () => {
    const code = 'tex.display`a` + tex.inline`b\nc` + tex`d\ne`'
    expect(findTexTemplates(code).map((formula) => formula.display)).toEqual([true, false, true])
  })
})

test('the formula under the mouse is the one around it, templates only in code', () => {
  const page = 'Soit $x$ et {tex`y`}.'
  expect(findFormula(page, 6, true)?.latex).toBe('x')
  expect(findFormula(page, 15, true)?.latex).toBe('y')
  expect(findFormula(page, 6, false)).toBeUndefined()
  expect(findFormula(page, 1, true)).toBeUndefined()
})
