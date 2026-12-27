import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { DiffAtPoint, SecondDerivative } from './AutomaticDifferentiation.step.tsx'

setDefaultTimeout(120_000)

describe('DiffAtPoint', () => {
  const question = { expr: 'x^3', a: 2 }

  test('a student who evaluates f at 2 + ε and takes its dual part is right', async () => {
    const code = dedent /* python */ `
      def f(x):
          return x**3

      f(2 + epsilon).dual
    `
    expect(await grade(DiffAtPoint, question, { code })).toBe(true)
  })

  test('a student who types the derivative computed by hand is wrong', async () => {
    expect(await grade(DiffAtPoint, question, { code: '12' })).toBe(false)
  })

  test('a student who takes the dual part at the wrong point is wrong', async () => {
    const code = dedent /* python */ `
      def f(x):
          return x**3

      f(3 + epsilon).dual
    `
    expect(await grade(DiffAtPoint, question, { code })).toBe(false)
  })
})

describe('SecondDerivative', () => {
  const question = { f: 'x^2 - 6x + 13' }

  test('a student who defines diff2 with two infinitesimals is right', async () => {
    const code = dedent /* python */ `
      def f(x):
          return x**2 - 6*x + 13

      def diff2(x):
          return f(x + epsilon + delta).dual.dual
    `
    expect(await grade(SecondDerivative, question, { code })).toBe(true)
  })

  test('a student whose diff2 gives the first derivative is wrong', async () => {
    const code = dedent /* python */ `
      def f(x):
          return x**2 - 6*x + 13

      def diff2(x):
          # delta is not used
          return f(x + epsilon).dual
    `
    expect(await grade(SecondDerivative, question, { code })).toBe(false)
  })
})
