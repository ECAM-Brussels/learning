import { describe, expect, test } from 'bun:test'
import { expr } from '.'
import { diagnoseDerivative, findDerivativeRule } from './derivatives'

const codes = (f: string, answer: string) =>
  diagnoseDerivative(expr(f), expr(answer), 'x').flatMap(({ name, made }) => (made ? [name] : []))

/** Every mistake of a diagnosis, with the place it is made in MathJSON. */
const list = (f: string, answer: string) =>
  diagnoseDerivative(expr(f), expr(answer), 'x').map(({ data: { part, ...data }, ...mistake }) => ({
    ...mistake,
    ...data,
    part: JSON.stringify(part.json),
  }))

describe('diagnoseDerivative', () => {
  test.each([
    ['x^2\\sin(3x)', '2x\\sin(3x) + x^2\\cos(3x)', 'chain-inner-forgotten'],
    ['x^2\\sin(3x)', '2x \\cdot 3\\cos(3x)', 'product-as-product'],
    ['x^2\\sin(3x)', '2x\\sin(3x)', 'product-one-term'],
    ['(x^2+1)^5', '5(x^2+1)^4', 'chain-inner-forgotten'],
    ['x^3 - 2x', '3x^3 - 2', 'power-exponent-kept'],
    ['x^3 - 2x', 'x^2 - 2', 'power-no-coefficient'],
    ['x^2 + 3', '2x + 3', 'constant-kept'],
    ['\\frac{e^{2x}}{x+1}', '\\frac{e^{2x} - 2e^{2x}(x+1)}{(x+1)^2}', 'quotient-sign'],
    ['\\frac{x}{x+1}', '\\frac{1}{x+1}', 'quotient-no-square'],
    ['\\frac{x^2}{x+1}', '2x', 'quotient-as-quotient'],
    ['\\sqrt{x}\\cos(x)', '\\frac{\\cos x}{2\\sqrt{x}} + \\sqrt{x}\\sin x', 'trig-sign'],
    ['\\sqrt{x^2+1}', '\\frac{1}{2\\sqrt{x^2+1}}', 'chain-inner-forgotten'],
    ['e^{x^2}', 'x^2 e^{x^2 - 1} \\cdot 2x', 'exponential-as-power'],
    ['2^x', '2^x', 'exponential-no-log'],
    ['\\log(x)', '\\frac{1}{x}', 'log-base-forgotten'],
    ['\\ln(x^2+1)', '\\frac{1}{x^2+1}', 'chain-inner-forgotten'],
  ])("(%s)' = %s comes from %s", (f, answer, code) => {
    expect(codes(f, answer)).toEqual([code as never])
  })

  test('the mistakes the function allows are listed too, each where it would be made, and only once', () => {
    const [sine, square, product] = ['\\sin(3x)', 'x^2', 'x^2\\sin(3x)'].map((f) =>
      JSON.stringify(expr(f).asWritten().json),
    )
    const listed = list('x^2\\sin(3x)', '2x\\sin(3x) + x^2\\cos(3x)')
    expect(listed[0]).toEqual({ name: 'chain-inner-forgotten', part: sine!, made: true })
    expect(
      new Set(listed.slice(1).map(({ name, part, made }) => `${name} ${part} ${made}`)),
    ).toEqual(
      new Set([
        `trig-sign ${sine} false`,
        `power-exponent-kept ${square} false`,
        `power-no-coefficient ${square} false`,
        `product-as-product ${product} false`,
        `product-one-term ${product} false`,
      ]),
    )
    expect(listed).toHaveLength(6)
  })

  test('a right answer still lists what could have gone wrong', () => {
    const listed = list('x^3 - 2x', '3x^2 - 2')
    expect(new Set(listed.map(({ name }) => name))).toEqual(
      new Set(['power-exponent-kept', 'power-no-coefficient']),
    )
  })

  test('two mistakes at once, when no single one gives the answer', () => {
    expect(codes('\\ln(x^2+1) + 3', '\\frac{1}{x^2+1} + 3').sort()).toEqual([
      'chain-inner-forgotten',
      'constant-kept',
    ])
  })

  test('a right answer, in any form, comes from no mistake', () => {
    expect(codes('x^2\\sin(3x)', '2x\\sin(3x) + 3x^2\\cos(3x)')).toEqual([])
    expect(codes('\\frac{1}{x}', '-x^{-2}')).toEqual([])
  })

  test('an answer no known mistake gives, such as an algebra slip, comes from none', () => {
    expect(codes('x^2\\sin(3x)', '2x\\sin(3x) + 3x^2\\cos(3x) + 1')).toEqual([])
  })

  test('a function these rules do not know is not diagnosed', () => {
    expect(codes('|x|', '1')).toEqual([])
  })
})

describe('findDerivativeRule', () => {
  const sin3x = ['Sin', ['InvisibleOperator', 3, 'x']]
  test.each([
    {
      f: 'x^2 + 3x - 1',
      rule: 'sum',
      parts: [
        ['Power', 'x', 2],
        ['InvisibleOperator', 3, 'x'],
      ],
    },
    { f: '3x^2', rule: 'constant-multiple', parts: [['Power', 'x', 2]] },
    { f: 'x^2\\sin(3x)', rule: 'product', parts: [['Power', 'x', 2], sin3x] },
    { f: '\\frac{x}{x+1}', rule: 'quotient', parts: ['x', ['Add', 'x', 1]] },
    { f: 'x\\sin x', rule: 'product', parts: ['x', ['Sin', 'x']] },
    { f: '3x^2\\sin(3x)', rule: 'product', parts: [['Power', 'x', 2], sin3x], constant: 3 },
    { f: '\\sin(3x)', rule: 'chain', parts: [sin3x[1]], outer: ['Sin', 'x'] },
    {
      f: '(x^2+1)^5',
      rule: 'chain',
      parts: [['Delimiter', ['Add', ['Power', 'x', 2], 1]]],
      outer: ['Power', 'x', 5],
    },
    {
      f: 'e^{2x}',
      rule: 'chain',
      parts: [['InvisibleOperator', 2, 'x']],
      outer: ['Power', 'ExponentialE', 'x'],
    },
    { f: '\\ln(x^2+1)', rule: 'chain', parts: [['Add', ['Power', 'x', 2], 1]], outer: ['Ln', 'x'] },
    { f: 'x^3', rule: 'table', parts: [] },
    { f: '\\cos x', rule: 'table', parts: [] },
  ])('$f is differentiated by the $rule rule', ({ f, ...found }) => {
    expect(findDerivativeRule(expr(f), 'x')).toEqual(found as never)
  })
})

describe('another variable', () => {
  test('diagnoses a derivative in t as in x', () => {
    expect(
      diagnoseDerivative(expr('\\sin(3t)'), expr('\\cos(3t)'), 't').flatMap(({ name, made }) =>
        made ? [name] : [],
      ),
    ).toEqual(['chain-inner-forgotten'])
  })
})
