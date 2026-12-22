import { describe, expect, test } from 'bun:test'
import { constant } from './constants'
import { expr, quantity } from './expr'
import {
  describeDimensionIssue,
  describeNumericIssue,
  describeRounding,
  diagnoseNumber,
  unitText,
} from './physics'

const symbols = {
  g: 'm/s^2',
  h: 'm',
  m: 'kg',
  v: 'm/s',
  t: 's',
  x: 'm',
  k: 'kg/s^2',
  omega: 'Hz',
  L: 'm',
}

describe('dimension', () => {
  test('of answers in mechanics', () => {
    expect(expr('\\sqrt{2gh}').dimension(symbols).dimension?.text).toBe('m/s')
    expect(expr('\\frac{1}{2}mv^2').dimension(symbols).dimension?.text).toBe('kg·m²/s²')
    expect(expr('2\\pi\\sqrt{\\frac{L}{g}}').dimension(symbols).dimension?.text).toBe('s')
    expect(expr('\\frac{\\Delta x}{t}').dimension(symbols).dimension?.text).toBe('m/s')
    expect(expr('\\cos(\\omega t)').dimension(symbols).dimension?.isDimensionless).toBe(true)
    expect(expr('x^{1/2}').dimension(symbols).dimension?.vector).toEqual([0.5, 0, 0, 0, 0, 0, 0])
  })

  test('finds what makes no sense', () => {
    expect(expr('v + t').dimension(symbols)).toEqual({
      dimension: undefined,
      issues: [
        {
          code: 'sum',
          dimensions: [
            [1, 0, -1, 0, 0, 0, 0],
            [0, 0, 1, 0, 0, 0, 0],
          ],
        },
      ],
    })
    expect(expr('\\sin(x)').dimension(symbols).issues).toEqual([
      { code: 'function', name: 'Sin', dimension: [1, 0, 0, 0, 0, 0, 0] },
    ])
    expect(expr('e^{t}').dimension(symbols).issues).toMatchObject([{ code: 'exponent' }])
    expect(expr('2^{x}').dimension(symbols).issues).toMatchObject([{ code: 'exponent' }])
    expect(expr('v = gt + h').dimension(symbols).issues).toMatchObject([{ code: 'sum' }])
    expect(expr('v = h').dimension(symbols).issues).toMatchObject([{ code: 'sides' }])
    expect(expr('\\frac{F}{m}').dimension(symbols).issues).toEqual([
      { code: 'unknown-symbol', symbol: 'F' },
    ])
  })

  test('compares with a unit', () => {
    expect(expr('\\frac{1}{2}mv^2').hasDimension('J', symbols)).toBe(true)
    expect(expr('mgh').hasDimension('J', symbols)).toBe(true)
    expect(expr('mg').hasDimension('J', symbols)).toBe(false)
    expect(expr('\\frac{v}{g}').hasDimension('s', symbols)).toBe(true)
    expect(expr('\\omega t').hasDimension(1, symbols)).toBe(true)
    expect(expr('\\sqrt{\\frac{k}{m}}').dimension(symbols).dimension?.measuresSameAs('Hz')).toBe(
      true,
    )
  })

  test('writes units in plain text and LaTeX', () => {
    expect(unitText([1, 1, -2, 0, 0, 0, 0])).toBe('kg·m/s²')
    expect(unitText([2, 1, -2, 0, -1, -1, 0])).toBe('kg·m²/(s²·K·mol)')
    expect(unitText([0, 0, -1, 0, 0, 0, 0])).toBe('1/s')
    expect(expr('mg').dimension(symbols).dimension?.latex()).toBe('\\mathrm{N}')
  })
})

describe('diagnose', () => {
  test('numbers', () => {
    expect(diagnoseNumber(9.82, 9.81)).toBeUndefined()
    expect(diagnoseNumber(-4.9, 4.9)).toEqual({ code: 'sign' })
    expect(diagnoseNumber(1200, 1.2)).toEqual({ code: 'power-of-ten', exponent: 3 })
    expect(diagnoseNumber(0.012, 1.2)).toEqual({ code: 'power-of-ten', exponent: -2 })
    expect(diagnoseNumber(100, 50)).toEqual({ code: 'factor', factor: 2 })
    expect(diagnoseNumber(25, 50)).toEqual({ code: 'factor', factor: 0.5 })
    expect(diagnoseNumber(2 * Math.PI * 3, 3)).toEqual({ code: 'factor', factor: 2 * Math.PI })
    expect(diagnoseNumber(144, 12)).toEqual({ code: 'power', exponent: 2 })
    expect(diagnoseNumber(57.3, 1)).toEqual({ code: 'angle-unit', written: 'deg' })
    expect(diagnoseNumber(7, 3)).toEqual({ code: 'unknown' })
    expect(diagnoseNumber(10.2, 10, { tolerance: 0.5 })).toBeUndefined()
    expect(diagnoseNumber(10.2, 10, { tolerance: 0.1 })).toEqual({ code: 'unknown' })
  })

  test('matches suspects within an absolute tolerance, as written with the same precision', () => {
    // An angle rounded to the tenth: 0.9 is the radians, 0.927, rounded likewise.
    const suspects = { radians: Math.atan(4 / 3) }
    expect(diagnoseNumber(0.9, 53.13, { tolerance: 0.1, suspects })).toEqual({
      code: 'suspect',
      name: 'radians',
    })
    expect(diagnoseNumber(0.9, 53.13, { tolerance: '0.1%', suspects })).toEqual({ code: 'unknown' })
  })

  test('checks the suspects first', () => {
    const issue = diagnoseNumber(20, 10, { suspects: { 'g-equals-20': 20 } })
    expect(issue).toEqual({ code: 'suspect', name: 'g-equals-20' })
    // @ts-expect-error: the name of a suspect is one of those given
    expect(issue?.code === 'suspect' && issue.name === 'other').toBe(false) // eslint-disable-line @typescript-eslint/no-unnecessary-condition -- A test of the type.
  })

  test('expressions', () => {
    expect(expr('-4.9').diagnose('4.9')).toEqual({ code: 'sign' })
    expect(expr('\\frac{9.81}{2}').diagnose('9.81')).toEqual({ code: 'factor', factor: 0.5 })
    expect(expr('9.8').diagnose('19.6', { suspects: { 'no-square': '9.8' } })).toEqual({
      code: 'suspect',
      name: 'no-square',
    })
  })

  test('quantities', () => {
    expect(quantity('1200', 'm').diagnose(['1.2', 'm'])).toEqual({
      code: 'power-of-ten',
      exponent: 3,
    })
    expect(quantity('1.2', 'km').diagnose(['1200', 'm'])).toBeUndefined()
    expect(quantity('1.2', 'km').diagnose(['1200', 'm'], { unit: 'm' })).toEqual({
      code: 'unit',
      expected: 'm',
    })
    expect(quantity('25', 'm/s').diagnose(['25', 'm'])).toEqual({
      code: 'dimension',
      written: 'm/s',
      expected: 'm',
    })
    expect(quantity('9.8', 'm/s^2').diagnose(['9.81', 'm/s^2'], { figures: 3 })).toEqual({
      code: 'significant-figures',
      written: 2,
      expected: 3,
    })
    expect(
      quantity('90', 'm/s').diagnose(['25', 'm/s'], { suspects: { 'km/h': ['90', 'km/h'] } }),
    ).toEqual({
      code: 'unknown',
    })
    expect(
      quantity('90', 'm/s').diagnose(['25', 'm/s'], {
        suspects: { 'not-converted': ['90', 'm/s'] },
      }),
    ).toEqual({
      code: 'suspect',
      name: 'not-converted',
    })
  })
})

describe('constants', () => {
  test('are quantities', async () => {
    expect(await constant('c').isEqual(['3e8', 'm/s'], { tolerance: '0.1%' })).toBe(true)
    expect(await constant('g').isEqual(['9.81', 'm/s^2'])).toBe(true)
    expect(constant('R').measuresSameAs('J/(mol*K)')).toBe(true)
    for (const name of ['h', 'hbar', 'e', 'k_B', 'G', 'epsilon_0', 'mu_0', 'm_e', 'm_p'] as const)
      expect(Number.isFinite(constant(name).magnitude.N())).toBe(true)
    // @ts-expect-error: not a constant
    expect(() => constant('pi')).toThrow()
  })
})

describe('feedback', () => {
  test('in French, with no-break spaces', () => {
    expect(describeNumericIssue({ code: 'power-of-ten', exponent: 3 })).toBe(
      "Le résultat est 1\u202f000 fois trop grand\u00a0: vérifiez les conversions d'unités.",
    )
    expect(describeNumericIssue({ code: 'factor', factor: 0.5 })).toBe(
      'Le résultat est 2 fois trop petit.',
    )
    expect(
      describeNumericIssue(
        { code: 'suspect', name: 'friction' },
        { friction: 'Avez-vous oublié le frottement\u202f?' },
      ),
    ).toBe('Avez-vous oublié le frottement\u202f?')
    expect(describeDimensionIssue({ code: 'unknown-symbol', symbol: 'F' })).toBe(
      "La grandeur F ne figure pas dans l'énoncé.",
    )
  })
})

describe('what a student reads', () => {
  const dimensionFeedback = (latex: string) =>
    expr(latex).dimension(symbols).issues.map(describeDimensionIssue)

  test('accepts roots, absolute values, floors and constants with their dimension', () => {
    expect(expr('\\sqrt[3]{x^3}').dimension(symbols).dimension?.text).toBe('m')
    expect(expr('|-v|').dimension(symbols).dimension?.text).toBe('m/s')
    expect(expr('\\lfloor x \\rfloor').dimension(symbols).dimension?.text).toBe('m')
    expect(expr('\\pi x^{-1}').dimension(symbols).dimension?.text).toBe('1/m')
    expect(expr('\\ln(\\frac{x}{L})').dimension(symbols).dimension?.isDimensionless).toBe(true)
    expect(expr('v = \\frac{x}{t}').dimension(symbols).dimension?.text).toBe('m/s')
  })

  test('that an exponent or a root must have no unit', () => {
    const message = 'Un exposant doit être un nombre sans unité.'
    expect(dimensionFeedback('x^t')).toEqual([message])
    expect(dimensionFeedback('e^{t}')).toEqual([message])
    expect(dimensionFeedback('\\sqrt[t]{x}')).toEqual([message])
  })

  test('that a function such as sin takes a number without unit', () => {
    expect(dimensionFeedback('\\sin(x)')).toEqual([
      "L'argument d'une fonction comme sin doit être sans unité, pas en m.",
    ])
  })

  test('that both sides of an equation must measure the same thing', () => {
    expect(dimensionFeedback('v = x')).toEqual([
      'Les deux membres ne se mesurent pas dans la même unité\u00a0: m/s et m.',
    ])
  })

  test('that quantities measured in different units cannot be added', () => {
    expect(dimensionFeedback('x + t')).toEqual([
      'On ne peut pas additionner ni soustraire des grandeurs qui ne se mesurent pas dans la même unité\u00a0: m, s.',
    ])
  })

  test('which symbol is not in the statement', () => {
    expect(dimensionFeedback('Fm')).toEqual(["La grandeur F ne figure pas dans l'énoncé."])
  })

  test('when the expression holds an operation of unknown dimension', () => {
    expect(describeDimensionIssue({ code: 'unsupported', operator: 'Integrate' })).toBe(
      "L'expression contient une opération dont on ne connaît pas la dimension.",
    )
  })

  test('how a wrong number relates to the right one', () => {
    const feedback = (written: number, expected: number) => {
      const issue = diagnoseNumber(written, expected)
      return issue && describeNumericIssue(issue)
    }
    expect(feedback(-4.9, 4.9)).toBe("Le résultat n'a pas le bon signe.")
    expect(feedback(0.012, 1.2)).toBe(
      "Le résultat est 100 fois trop petit\u00a0: vérifiez les conversions d'unités.",
    )
    expect(feedback(2 * Math.PI, 2)).toBe('Le résultat est π fois trop grand.')
    expect(feedback(1, 2 * Math.PI)).toBe('Le résultat est 2π fois trop petit.')
    expect(feedback(0.25, 1)).toBe('Le résultat est 4 fois trop petit.')
    expect(feedback(144, 12)).toBe(
      'Le résultat est le carré de la valeur attendue\u00a0: une puissance est de trop.',
    )
    expect(feedback(3, 9)).toBe(
      'Le résultat est la racine carrée de la valeur attendue\u00a0: il manque une puissance.',
    )
    expect(feedback(57.3, 1)).toBe("Le résultat semble en degrés, alors qu'on l'attend en radians.")
    expect(feedback(1 / 57.3, 1)).toBe(
      "Le résultat semble en radians, alors qu'on l'attend en degrés.",
    )
    expect(feedback(0.5, 0)).toBe("Le résultat n'est pas le bon.")
    expect(feedback(0, 0)).toBeUndefined()
  })

  test('the name of a suspect that the exercise does not describe', () => {
    expect(describeNumericIssue({ code: 'suspect', name: 'friction' })).toBe('friction')
  })

  test('that a right quantity has the wrong unit, dimension or precision', () => {
    expect(describeNumericIssue({ code: 'dimension', written: 'm/s', expected: 'm' })).toBe(
      "Le résultat se mesure en m/s, alors qu'on attend une grandeur en m.",
    )
    expect(describeNumericIssue({ code: 'unit', expected: 'km' })).toBe(
      "Le résultat est juste, mais il faut l'exprimer en km.",
    )
    expect(describeNumericIssue({ code: 'significant-figures', written: 2, expected: 3 })).toBe(
      "Le résultat est juste, mais il faut l'écrire avec 3 chiffres significatifs.",
    )
  })

  test('to how many decimals to round, as a statement says it', () => {
    expect([0, 1, 2, 3].map(describeRounding)).toEqual([
      "à l'unité",
      'au dixième',
      'au centième',
      'à 3 décimales',
    ])
  })
})
