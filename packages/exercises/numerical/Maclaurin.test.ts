import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { Maclaurin } from './Maclaurin'

setDefaultTimeout(120_000)

/** The code of the page's example, for cos x, plotting the polynomials of these orders, with the axes named if asked. */
const plot = (orders: number[], labels = true) => dedent /* python */ `
  import math
  import matplotlib.pyplot as plt
  import numpy as np

  def diff(n, x):
      if n == 0:
          return np.cos(x)
      else:
          return diff(n - 1, x + eps(n)).dual

  def maclaurin(x, N):
      return sum([diff(n, 0) * x**n / math.factorial(n) for n in range(N + 1)])

  x = np.linspace(-3, 3, 100)
  plt.plot(x, diff(0, x))
  ${orders.map((n) => `plt.plot(x, maclaurin(x, ${n}))`).join('\n')}
  ${labels ? 'plt.xlabel("x")\nplt.ylabel("y")' : ''}
`

describe('Maclaurin', () => {
  const question = { f: '\\cos x', N: [2, 4], I: [-3, 3] as [number, number] }

  test("a student who plots cos x and its polynomials of orders 2 and 4, as the page's example does, is right", async () => {
    expect(await grade(Maclaurin, question, { code: plot([2, 4]) })).toBe(true)
  })

  test('a student who plots a polynomial of another order is wrong', async () => {
    expect(await grade(Maclaurin, question, { code: plot([2, 3]) })).toBe(false)
  })

  test('a student who leaves the axes unnamed is wrong', async () => {
    expect(await grade(Maclaurin, question, { code: plot([2, 4], false) })).toBe(false)
  })
})
