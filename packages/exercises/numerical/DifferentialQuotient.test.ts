import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { DifferentialQuotient } from './DifferentialQuotient.step.tsx'

setDefaultTimeout(120_000)

describe('DifferentialQuotient', () => {
  test('a student who prints the forward quotient of x² at 1 with h = 0.1 is right', async () => {
    const code = dedent /* python */ `
      f = lambda x: x**2
      print((f(1 + 0.1) - f(1)) / 0.1)
    `
    expect(await grade(DifferentialQuotient, { f: 'x^2', x: '1', h: '0.1' }, { code })).toBe(true)
  })

  test('a student who prints the backward quotient where the forward one is asked is wrong', async () => {
    const code = dedent /* python */ `
      f = lambda x: x**2
      print((f(1) - f(1 - 0.1)) / 0.1)
    `
    expect(await grade(DifferentialQuotient, { f: 'x^2', x: '1', h: '0.1' }, { code })).toBe(false)
  })

  test('a student who prints the central quotient when asked is right', async () => {
    const question = { f: '\\sin x', x: '1', h: '0.01', type: 'central' as const }
    const code = dedent /* python */ `
      import numpy as np

      f = lambda x: np.sin(x)
      h = 0.01
      print((f(1 + h) - f(1 - h)) / (2 * h))
    `
    expect(await grade(DifferentialQuotient, question, { code })).toBe(true)
  })

  test('a student who prints nothing is wrong', async () => {
    const code = dedent /* python */ `
      f = lambda x: x**2
      q = (f(1 + 0.1) - f(1)) / 0.1
    `
    expect(await grade(DifferentialQuotient, { f: 'x^2', x: '1', h: '0.1' }, { code })).toBe(false)
  })
})

describe('DifferentialQuotient with a tiny step', () => {
  test('a student who has Python compute the quotient is right, one who types the derivative is wrong', async () => {
    const question = { f: 'x^2', x: '1', h: '10^{-6}' }
    const computed = 'f = lambda x: x**2\nh = 10**-6\nprint((f(1 + h) - f(1)) / h)'
    expect(await grade(DifferentialQuotient, question, { code: computed })).toBe(true)
    expect(await grade(DifferentialQuotient, question, { code: 'print(2.000001)' })).toBe(false)
  })
})
