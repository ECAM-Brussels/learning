import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { NumericalIntegral } from './NumericalIntegral'

setDefaultTimeout(120_000)

describe('NumericalIntegral', () => {
  const trapezoid = {
    prompt: () => (
      <p>Estimez l'aire sous sin x sur [0, π] par les trapèzes, avec 50 intervalles.</p>
    ),
    f: '\\sin(x)',
    a: 0,
    b: Math.PI,
    n: 50,
    method: 'trapezoid' as const,
  }

  test('a student who sums trapezoids over a linspace is right', async () => {
    const code = dedent /* python */ `
      import numpy as np

      x, dx = np.linspace(0, np.pi, 50, endpoint=False, retstep=True)
      y = (np.sin(x) + np.sin(x + dx)) / 2
      sum(y * dx)
    `
    expect(await grade(NumericalIntegral, trapezoid, { code })).toBe(true)
  })

  test('a student who sums midpoint rectangles where trapezoids are asked is wrong', async () => {
    const code = dedent /* python */ `
      import numpy as np

      x, dx = np.linspace(0, np.pi, 50, endpoint=False, retstep=True)
      sum(np.sin(x + dx / 2) * dx)
    `
    expect(await grade(NumericalIntegral, trapezoid, { code })).toBe(false)
  })

  test('a student who takes 51 points, ends included, rather than 50 intervals is wrong', async () => {
    const code = dedent /* python */ `
      import numpy as np

      x, dx = np.linspace(0, np.pi, 50, retstep=True)
      y = (np.sin(x) + np.sin(x + dx)) / 2
      sum(y * dx)
    `
    expect(await grade(NumericalIntegral, trapezoid, { code })).toBe(false)
  })

  test('a student who types the exact value is wrong', async () => {
    expect(await grade(NumericalIntegral, trapezoid, { code: 'import numpy as np\n2' })).toBe(false)
  })

  test('for an average, a student must divide by the length of the interval', async () => {
    const question = {
      prompt: () => <p>Approximez la valeur moyenne de 1/x sur [2, 5].</p>,
      f: '\\frac{1}{x}',
      a: 2,
      b: 5,
      n: 150,
      method: 'trapezoid' as const,
      average: true,
    }
    const integral = dedent /* python */ `
      import numpy as np

      x, dx = np.linspace(2, 5, 150, endpoint=False, retstep=True)
      y = (1 / x + 1 / (x + dx)) / 2
      sum(y * dx)
    `
    expect(await grade(NumericalIntegral, question, { code: `${integral} / 3` })).toBe(true)
    expect(await grade(NumericalIntegral, question, { code: integral })).toBe(false)
  })
})
