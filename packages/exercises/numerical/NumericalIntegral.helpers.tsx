import { dedent } from 'es-toolkit'
import * as v from 'valibot'

const methods = {
  left: 'f(x)',
  right: 'f(x + dx)',
  midpoint: 'f(x + dx / 2)',
  trapezoid: '(f(x) + f(x + dx)) / 2',
  simpson: '(f(x) + 4 * f(x + dx / 2) + f(x + dx)) / 6',
}

/** Where each method evaluates f, as the coach names it. */
export const evaluated = {
  left: 'les bornes gauches',
  right: 'les bornes droites',
  midpoint: 'les points milieux',
  trapezoid: 'la moyenne des deux bornes, la règle des trapèzes',
  simpson: 'la règle de Simpson',
}

type Method = keyof typeof methods

/** The methods a student may use instead of `method`, Simpson's rule aside. */
export const listOtherMethods = (method: Method) =>
  (['left', 'right', 'midpoint', 'trapezoid'] as const).filter((other) => other !== method)

/** The sum a method gives with `n` intervals, once `f` is defined: an average once divided by the interval's length. */
export const sum = (
  data: { a: number; b: number; average: boolean },
  n: number,
  method: Method,
  dx = 'dx',
) =>
  dedent /* python */ `
    x, dx = np.linspace(${data.a}, ${data.b}, ${n}, endpoint=False, retstep=True)
    y = ${methods[method]}
    np.sum(y * ${dx}) ${data.average ? `/ (${data.b - data.a})` : ``}
  `

export const NumericalIntegralData = {
  prompt: 'jsx',
  average: v.optional(v.boolean(), false),
  f: 'expr',
  a: 'number',
  b: 'number',
  n: 'number',
  method: v.union([
    v.literal('left'),
    v.literal('right'),
    v.literal('midpoint'),
    v.literal('trapezoid'),
    v.literal('simpson'),
  ]),
} as const
