import { describe, expect, test } from 'bun:test'
import { expr } from './expr'
import { diagnoseAntiderivative, integrateByTable, listAntiderivativeMistakes } from './integrals'

const codes = (f: string, answer: string) =>
  diagnoseAntiderivative(expr(f), expr(answer)).map((mistake) => mistake.code)

describe('diagnoseAntiderivative', () => {
  test.each([
    ['x^3', '\\frac{x^4}{2}', 'coefficient'],
    ['x^3', 'x^4 + C', 'power-not-divided'],
    ['x^3', '3x^2', 'differentiated'],
    ['\\frac{1}{x^2}', '\\ln(x^2)', 'reciprocal-power-as-log'],
    ['\\frac{1}{x^2+1}', '\\ln(x^2+1)', 'log-of-denominator'],
    ['\\sin x', '\\cos x + C', 'trig-sign'],
    ['\\cos(3x)', '\\sin(3x) + C', 'inner-not-divided'],
    ['\\cos(3x)', '3\\sin(3x)', 'inner-multiplied'],
    ['e^{2x}', 'e^{2x}', 'inner-not-divided'],
    ['e^x', '\\frac{e^{x+1}}{x+1}', 'exponential-as-power'],
    ['2^x', '2^x', 'exponential-no-log'],
    ['x + 3', '\\frac{x^2}{2} + 3', 'constant-kept'],
    ['x e^x', '\\frac{x^2}{2} e^x', 'product-as-product'],
    ['3x^2 + \\sin x', 'x^3 + \\cos x + C', 'trig-sign'],
  ])('∫%s = %s comes from %s', (f, answer, code) => {
    expect(codes(f, answer)).toContain(code as never)
  })

  test('a constant factor wrong, whatever the integral, with the factor', () => {
    expect(diagnoseAntiderivative(expr('x\\cos(x^2)'), expr('\\sin(x^2)'))).toEqual([
      { code: 'coefficient', at: expr('x\\cos(x^2)').json, factor: 2 },
    ])
  })

  test('the place of a mistake is the term, as written', () => {
    expect(
      diagnoseAntiderivative(expr('x^2 + \\cos(3x)'), expr('\\frac{x^3}{3} + \\sin(3x)')),
    ).toEqual([{ code: 'inner-not-divided', at: ['Cos', ['InvisibleOperator', 3, 'x']] }])
  })

  test('a right answer, with or without its constant, comes from no mistake', () => {
    expect(codes('x^3', '\\frac{x^4}{4} + C')).toEqual([])
    expect(codes('x e^x', '(x - 1)e^x')).toEqual([])
  })

  test('an answer no known mistake gives comes from none', () => {
    expect(codes('x^3', 'x^2 + x')).toEqual([])
  })
})

describe('listAntiderivativeMistakes', () => {
  test('lists the mistakes this integral allows, where they would be made', () => {
    const cos3x = ['Cos', ['InvisibleOperator', 3, 'x']]
    expect(listAntiderivativeMistakes(expr('\\cos(3x)'))).toEqual([
      { code: 'differentiated', at: cos3x },
      { code: 'trig-sign', at: cos3x },
      { code: 'inner-not-divided', at: cos3x },
      { code: 'inner-multiplied', at: cos3x },
    ] as never)
  })
})

describe('integrateByTable', () => {
  test.each([
    '3x^2 + \\cos(2x)',
    'e^{-x} - \\frac{2}{x^3}',
    '\\frac{1}{2x+1}',
    '5',
    '\\sqrt{x}',
    '2^x',
  ])('∫%s is found by the table, and differentiates back to it', (f) => {
    const primitive = integrateByTable(expr(f))
    expect(primitive).toBeDefined()
    expect(diagnoseAntiderivative(expr(f), { json: primitive! })).toEqual([])
  })

  test.each(['x e^x', '\\sin(x^2)', '\\frac{x}{x^2+1}'])('∫%s needs a technique', (f) => {
    expect(integrateByTable(expr(f))).toBeUndefined()
  })
})
