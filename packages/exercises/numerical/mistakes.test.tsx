import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { showFeedback } from '../python/feedback.testing'
import { DiffAtPoint } from './AutomaticDifferentiation.step.tsx'
import { Calculator } from './Calculator'
import { DifferentialQuotient } from './DifferentialQuotient.step.tsx'
import { NewtonRaphson } from './NewtonRaphson.step.tsx'
import { NumericalIntegral } from './NumericalIntegral.step.tsx'
import { Optimisation } from './Optimisation.step.tsx'

setDefaultTimeout(120_000)

describe('What the coach tells a student whose calculation is wrong', () => {
  test('that a power is written ** after 4^3', async () => {
    const text = await showFeedback(
      'mistake-power',
      () => <Calculator id="mistake-power" prompt="4^3" answer={64} />,
      '4^3',
      'puissance',
    )
    expect(text).toContain('En Python, la puissance s’écrit **')
  })

  test('to import math, when the code uses it without', async () => {
    const text = await showFeedback(
      'mistake-import',
      () => <Calculator id="mistake-import" prompt="\sqrt{67}" answer={Math.sqrt(67)} />,
      'math.sqrt(67)',
      'importé',
    )
    expect(text).toContain('math n’est pas encore importé')
  })

  test('that sqrt comes from math, when the code calls it alone', async () => {
    const text = await showFeedback(
      'mistake-sqrt',
      () => <Calculator id="mistake-sqrt" prompt="\sqrt{67}" answer={Math.sqrt(67)} />,
      'sqrt(67)',
      'vient du module',
    )
    expect(text).toContain('sqrt vient du module math')
  })

  test('that math.log is the natural logarithm, where log10 is asked', async () => {
    const text = await showFeedback(
      'mistake-log',
      () => <Calculator id="mistake-log" prompt="\log_{10}(85)" answer={1.9294189257142926} />,
      'import math\nmath.log(85)',
      'logarithme naturel',
    )
    expect(text).toContain('le logarithme en base 10 s’écrit math.log10')
  })

  test('that the imaginary number is written 1j, after i**2', async () => {
    const text = await showFeedback(
      'mistake-imaginary',
      () => <Calculator id="mistake-imaginary" prompt="i^2" answer="(-1+0j)" />,
      'i**2',
      'imaginaire',
    )
    expect(text).toContain('s’écrit 1j en Python')
  })

  test('to write the calculation, after typing the result of 0.1 · 0.1', async () => {
    const question = { prompt: '0.1 \\cdot 0.1', answer: 0.1 * 0.1, inexact: ['0.1'] }
    const text = await showFeedback(
      'mistake-typed',
      () => <Calculator id="mistake-typed" {...question} />,
      '0.01',
      'calcul lui-même',
    )
    expect(text).toContain('c’est Python qui doit le faire')
  })
})

describe('What the coach tells a student whose difference quotient is wrong', () => {
  test('which quotient the code computes, when it is another', async () => {
    const code = dedent /* python */ `
      f = lambda x: x**2
      (f(1) - f(1 - 0.1)) / 0.1
    `
    const text = await showFeedback(
      'mistake-backward',
      () => <DifferentialQuotient id="mistake-backward" f="x^2" x="1" h="0.1" />,
      code,
      'quotient arrière',
    )
    expect(text).toContain('le quotient avant est (f(a + h) - f(a)) / h')
  })

  test('that the difference is still to divide by h', async () => {
    const code = dedent /* python */ `
      f = lambda x: x**2
      f(1 + 0.1) - f(1)
    `
    const text = await showFeedback(
      'mistake-no-h',
      () => <DifferentialQuotient id="mistake-no-h" f="x^2" x="1" h="0.1" />,
      code,
      'division par',
    )
    expect(text).toContain('Il manque la division par h')
  })
})

describe('What the coach tells a student whose automatic differentiation is wrong', () => {
  test('that the derivative is the dual part of f(a + epsilon)', async () => {
    const code = dedent /* python */ `
      def f(x):
          return x**3

      f(2 + epsilon)
    `
    const text = await showFeedback(
      'mistake-dual',
      () => <DiffAtPoint id="mistake-dual" expr="x^3" a={2} />,
      code,
      'nombre dual',
    )
    expect(text).toContain('dont la dérivée est la partie .dual')
  })

  test('how many iterations Newton-Raphson asks for, when the loop does another number', async () => {
    const code = dedent /* python */ `
      import numpy as np

      def f(x):
          return np.sin(x)

      x = 3
      for i in range(6):
          x = x - f(x) / f(x + epsilon).dual
      x
    `
    const text = await showFeedback(
      'mistake-range',
      () => <NewtonRaphson id="mistake-range" expr="\sin{x}" x0={3} n={5} />,
      code,
      'L’énoncé demande',
    )
    expect(text).toContain('L’énoncé demande 5 itérations\u00a0: écris range(5)')
  })

  test('that Newton-Raphson iterates once too often, when that changes the value', async () => {
    const code = dedent /* python */ `
      def f(x):
          return x**2 - 3

      x = 1.5
      x = x - f(x) / f(x + epsilon).dual
      x = x - f(x) / f(x + epsilon).dual
      x
    `
    const text = await showFeedback(
      'mistake-iterations',
      () => <NewtonRaphson id="mistake-iterations" expr="x^2 - 3" x0={1.5} n={1} />,
      code,
      'itération de plus',
    )
    expect(text).toContain('une itération de plus que celle demandée')
  })

  test('that the stopping condition takes the absolute value of the derivative', async () => {
    const code = dedent /* python */ `
      def f(x):
          return x**2 - 6*x + 13

      x = 0
      while f(x + epsilon).dual > 1e-7:
          x = x - 0.1 * f(x + epsilon).dual
      x
    `
    const text = await showFeedback(
      'mistake-abs',
      () => <Optimisation id="mistake-abs" method="gradient" f="x^2 - 6x + 13" error="10^{-7}" />,
      code,
      'valeur absolue',
    )
    expect(text).toContain('Sans valeur absolue')
  })
})

describe('What the coach tells a student whose numerical integral is wrong', () => {
  test('that n points make n − 1 intervals', async () => {
    const code = dedent /* python */ `
      import numpy as np

      x = np.linspace(0, np.pi, 50)
      dx = x[1] - x[0]
      np.sum((np.sin(x[:-1]) + np.sin(x[1:])) / 2 * dx)
    `
    const text = await showFeedback(
      'mistake-points',
      () => (
        <NumericalIntegral
          id="mistake-points"
          prompt="Trapèzes"
          f="\sin(x)"
          a={0}
          b={Math.PI}
          n={50}
          method="trapezoid"
        />
      ),
      code,
      'intervalles',
    )
    expect(text).toContain('donne 50 points, donc 49 intervalles')
  })

  test('which points the sum evaluates f at, when they are others', async () => {
    const code = dedent /* python */ `
      import numpy as np

      x = np.linspace(0, 5, 101)
      dx = x[1] - x[0]
      np.sum((3 * x[:-1]**2 + 2 * x[:-1] + 1) * dx)
    `
    const text = await showFeedback(
      'mistake-left',
      () => (
        <NumericalIntegral
          id="mistake-left"
          prompt="Bornes droites"
          f="3x^2 + 2x + 1"
          a={0}
          b={5}
          n={100}
          method="right"
        />
      ),
      code,
      'bornes gauches',
    )
    expect(text).toContain('l’énoncé demande les bornes droites')
  })
})
