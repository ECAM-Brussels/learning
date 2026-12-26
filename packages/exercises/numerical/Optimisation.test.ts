import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { Optimisation } from './Optimisation.step.tsx'

setDefaultTimeout(120_000)

const f = dedent /* python */ `
  def f(x):
      return x**2 - 9*x + 13
`

describe('Optimisation with Newton-Raphson', () => {
  const question = { method: 'newton' as const, f: 'x^2 - 9x + 13', error: '10^{-7}' }

  test('a student who iterates with both derivatives until |f′(x)| ≤ 10⁻⁷ is right', async () => {
    const code = dedent /* python */ `
      ${f}

      x = 0
      while abs(f(x + epsilon).dual) > 1e-7:
          x = x - f(x + epsilon).dual / f(x + epsilon + delta).dual.dual
      x
    `
    expect(await grade(Optimisation, question, { code })).toBe(true)
  })

  test('a student who gives the minimum found by hand is wrong', async () => {
    expect(await grade(Optimisation, question, { code: '4.5' })).toBe(false)
  })
})

describe('Optimisation by gradient descent', () => {
  const question = { method: 'gradient' as const, f: 'x^2 - 9x + 13', error: '10^{-7}' }
  const descent = (stop: string) => dedent /* python */ `
    ${f}

    x = 0
    while abs(f(x + epsilon).dual) > ${stop}:
        x = x - 0.1 * f(x + epsilon).dual
    x
  `

  test('a student who steps against the derivative until |f′(x)| ≤ 10⁻⁷ is right', async () => {
    expect(await grade(Optimisation, question, { code: descent('1e-7') })).toBe(true)
  })

  test('a student who stops as soon as |f′(x)| ≤ 10⁻² is wrong', async () => {
    expect(await grade(Optimisation, question, { code: descent('1e-2') })).toBe(false)
  })

  test("a student who uses Newton-Raphson's second derivative is wrong", async () => {
    const code = dedent /* python */ `
      ${f}

      x = 0
      while abs(f(x + epsilon).dual) > 1e-7:
          x = x - f(x + epsilon).dual / f(x + epsilon + delta).dual.dual
      x
    `
    expect(await grade(Optimisation, question, { code })).toBe(false)
  })
})
