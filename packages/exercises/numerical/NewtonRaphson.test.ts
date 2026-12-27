import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { NewtonRaphson } from './NewtonRaphson.step.tsx'

setDefaultTimeout(120_000)

describe('NewtonRaphson', () => {
  test('a student who writes out two steps toward √3 with dual numbers is right, one step short is wrong', async () => {
    const question = { expr: 'x^2 - 3', x0: 1.5, n: 2, loop: false }
    const step = 'x = x - f(x) / f(x + epsilon).dual\n'
    const start = dedent /* python */ `
      def f(x):
          return x**2 - 3

      x = 1.5
    `
    expect(await grade(NewtonRaphson, question, { code: `${start}\n${step}${step}x` })).toBe(true)
    expect(await grade(NewtonRaphson, question, { code: `${start}\n${step}x` })).toBe(false)
  })

  test('with several steps, a student must loop over range(n)', async () => {
    const question = { expr: '\\ln{x}', x0: 2, n: 5 }
    const loop = dedent /* python */ `
      import numpy as np

      def f(x):
          return np.log(x)

      x = 2
      for i in range(5):
          x = x - f(x) / f(x + epsilon).dual
      x
    `
    const unrolled = dedent /* python */ `
      import numpy as np

      def f(x):
          return np.log(x)

      x = 2
      x = x - f(x) / f(x + epsilon).dual
      x = x - f(x) / f(x + epsilon).dual
      x = x - f(x) / f(x + epsilon).dual
      x = x - f(x) / f(x + epsilon).dual
      x = x - f(x) / f(x + epsilon).dual
      x
    `
    expect(await grade(NewtonRaphson, question, { code: loop })).toBe(true)
    expect(await grade(NewtonRaphson, question, { code: unrolled })).toBe(false)
  })

  test('a student who derives by hand rather than with dual numbers is wrong, even with the right number', async () => {
    const question = { expr: 'x^2 - 3', x0: 1.5, n: 2, loop: false }
    const byHand = dedent /* python */ `
      x = 1.5
      x = x - (x**2 - 3) / (2 * x)
      x = x - (x**2 - 3) / (2 * x)
      x
    `
    expect(await grade(NewtonRaphson, question, { code: byHand })).toBe(false)
  })
})
