import { describe, expect, test } from 'bun:test'
import { expr } from '.'
import { diagnoseAntiderivative, integrateByTable } from './integrals'

const list = (f: string, answer: string) =>
  diagnoseAntiderivative(expr(f), expr(answer), 'x').map(
    ({ data: { part, ...data }, ...mistake }) => ({
      ...mistake,
      ...data,
      part: JSON.stringify(part.json),
    }),
  )

const findMade = (f: string, answer: string) => list(f, answer).filter(({ made }) => made)

const writePart = (part: string) => JSON.stringify(expr(part).asWritten().json)

const codes = (f: string, answer: string) => findMade(f, answer).map((mistake) => mistake.name)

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
    expect(findMade('x\\cos(x^2)', '\\sin(x^2)')).toEqual([
      { name: 'coefficient', part: writePart('x\\cos(x^2)'), made: true, factor: 2 },
    ])
  })

  test('the place of a mistake is the term, as written', () => {
    expect(findMade('x^2 + \\cos(3x)', '\\frac{x^3}{3} + \\sin(3x)')).toEqual([
      { name: 'inner-not-divided', part: writePart('\\cos(3x)'), made: true },
    ])
  })

  test('the mistakes this integral allows are listed too, where they would be made', () => {
    const part = writePart('\\cos(3x)')
    expect(list('\\cos(3x)', '\\frac{1}{3}\\sin(3x) + C')).toEqual([
      { name: 'differentiated', part, made: false },
      { name: 'trig-sign', part, made: false },
      { name: 'inner-not-divided', part, made: false },
      { name: 'inner-multiplied', part, made: false },
      { name: 'coefficient', part, made: false },
    ])
  })

  test('a right answer, with or without its constant, comes from no mistake', () => {
    expect(codes('x^3', '\\frac{x^4}{4} + C')).toEqual([])
    expect(codes('x e^x', '(x - 1)e^x')).toEqual([])
  })

  test('an answer no known mistake gives comes from none', () => {
    expect(codes('x^3', 'x^2 + x')).toEqual([])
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
    const primitive = integrateByTable(expr(f), 'x')
    expect(primitive).toBeDefined()
    expect(
      diagnoseAntiderivative(expr(f), { json: primitive! }, 'x').filter(({ made }) => made),
    ).toEqual([])
  })

  test.each(['x e^x', '\\sin(x^2)', '\\frac{x}{x^2+1}'])('∫%s needs a technique', (f) => {
    expect(integrateByTable(expr(f), 'x')).toBeUndefined()
  })
})

describe('the technique an integral calls for', () => {
  test.each([
    ['x^3', 'table'],
    ['x\\cos(x^2)', 'substitution'],
    ['x e^x', 'parts'],
    ['e^x \\sin x', 'cyclic-parts'],
    ['\\frac{1}{x(x+1)}', 'partial-fractions'],
    ['\\sin^2 x', 'trigonometric-identities'],
    ['\\sqrt{4 - x^2}', 'trigonometric-substitution'],
  ])('∫%s calls for %s', async (f, technique) => {
    expect((await expr(f).findIntegrationTechnique())?.technique).toBe(technique as never)
  })

  test('a substitution names its u, integration by parts its u and dv', async () => {
    const substitution = await expr('x\\cos(x^2)').findIntegrationTechnique()
    expect(await substitution?.u?.isEqual('x^2')).toBe(true)
    const parts = await expr('x e^x').findIntegrationTechnique()
    expect(await parts?.u?.isEqual('x')).toBe(true)
    expect(await parts?.dv?.isEqual('e^x')).toBe(true)
  })

  // Three changes of variable, each several requests to SymAPI in turn: 3 to 4 s in CI, past 5 s in the merge queue.
  test("a student's change of variable: the integral in the new variable when it fits, null when the old remains", async () => {
    expect(
      await (await expr('x\\cos(x^2)').changeVariable({ u: 'x^2' }))?.isEqual('\\frac{\\cos u}{2}'),
    ).toBe(true)
    expect(
      await (await expr('t\\cos(t^2)').changeVariable({ v: 't^2' }))?.isEqual('\\frac{\\cos v}{2}'),
    ).toBe(true)
    expect(await expr('x\\cos(x^2)').changeVariable({ u: 'x + \\sin x' })).toBeNull()
  }, 15_000)

  test('a trigonometric substitution in the angle its expression names', async () => {
    const found = await expr('\\sqrt{4 - t^2}').findIntegrationTechnique('t', 'phi')
    expect(await found?.x?.isEqual('2\\sin\\phi')).toBe(true)
    const integrand = await expr('\\sqrt{1 - t^2}').substituteTrigonometric({ t: '\\sin\\phi' })
    expect(await integrand?.isEqual('\\cos^2\\phi')).toBe(true)
  })

  test('a constant is integrated in the variable named, never one assumed', () => {
    expect(() => expr('5').integrate()).toThrow('Name the variable')
    expect(expr('5').integrate('t').toString()).toContain('t')
  })

  test('integration by parts with a u: its derivative and v', async () => {
    const found = await expr('x e^x').findPartsFactors('x')
    expect(await found?.du.isEqual(1)).toBe(true)
    expect(await found?.v.isEqual('e^x')).toBe(true)
  })

  test('the choices of what to substitute or differentiate: the right one, and parts of the function a student might take', async () => {
    const substitution = await expr('x\\cos(x^2)').listCandidates('substitution')
    expect(await substitution.right?.isEqual('x^2')).toBe(true)
    expect(substitution.others).toHaveLength(1)
    expect(await substitution.others[0]?.isEqual('\\cos(x^2)')).toBe(true)
    const parts = await expr('t e^t').listCandidates('parts')
    expect(await parts.right?.isEqual('t')).toBe(true)
    expect(await parts.others[0]?.isEqual('e^t')).toBe(true)
  })
})
