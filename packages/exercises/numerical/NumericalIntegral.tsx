import { createDerivedStep } from '@learning/core'
import { dedent } from 'es-toolkit'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { gives, showsNothing } from '../python/mistakes'

const methods = {
  left: 'f(x)',
  right: 'f(x + dx)',
  midpoint: 'f(x + dx / 2)',
  trapezoid: '(f(x) + f(x + dx)) / 2',
  simpson: '(f(x) + 4 * f(x + dx / 2) + f(x + dx)) / 6',
}

/** Where each method evaluates f, as the coach names it. */
const evaluated = {
  left: 'les bornes gauches',
  right: 'les bornes droites',
  midpoint: 'les points milieux',
  trapezoid: 'la moyenne des deux bornes, la règle des trapèzes',
  simpson: 'la règle de Simpson',
}

type Method = keyof typeof methods

/** The sum a method gives with `n` intervals: an average once divided by the interval's length. */
const sum = (
  data: { f: { python(): string }; a: number; b: number; average: boolean },
  n: number,
  method: Method,
  dx = 'dx',
) =>
  dedent /* python */ `
    import numpy as np

    def f(x):
      return ${data.f.python()}

    x, dx = np.linspace(${data.a}, ${data.b}, ${n}, endpoint=False, retstep=True)
    y = ${methods[method]}
    np.sum(y * ${dx}) ${data.average ? `/ (${data.b - data.a})` : ``}
  `

export const NumericalIntegral = createDerivedStep(PythonCode, {
  schema: {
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
  },
  data: (props) => ({
    prompt: props.prompt,
    tests: (expect) => ({
      'Contient "sum"': expect.code.toMatch(/sum/),
      'Contient "linspace"': expect.code.toMatch(/linspace/),
      'Le résultat est correct': expect
        .output()
        .toEqualThatOf(sum(props, props.n, props.method), 1e-10),
    }),
    mistakes: (expect) => {
      const right = sum(props, props.n, props.method)
      return {
        [`\`np.linspace(a, b, ${props.n})\` donne ${props.n} points, donc ${props.n - 1} intervalles\u00a0: pour ${props.n} intervalles, il faut ${props.n + 1} points.`]:
          gives(expect, sum(props, props.n - 1, props.method), 1e-10, right),
        ...Object.fromEntries(
          (['left', 'right', 'midpoint', 'trapezoid'] as const)
            .filter((method) => method !== props.method)
            .map((method) => [
              `Ta somme évalue f sur ${evaluated[method]}\u00a0: l’énoncé demande ${evaluated[props.method]}.`,
              gives(expect, sum(props, props.n, method), 1e-10, right),
            ]),
        ),
        'Il manque la largeur des intervalles\u00a0: chaque terme de la somme est l’aire d’un rectangle, sa hauteur fois `dx`.':
          gives(expect, sum(props, props.n, props.method, '1'), 1e-10, right),
        ...(props.average
          ? {
              'Tu donnes l’aire sous la courbe\u00a0: la valeur moyenne la divise par la longueur de l’intervalle.':
                gives(
                  expect,
                  sum({ ...props, average: false }, props.n, props.method),
                  1e-10,
                  right,
                ),
            }
          : {}),
        'Calcule la somme toi-même, avec `np.sum`\u00a0: l’exercice t’apprend la méthode que cette fonction de NumPy ou SciPy cache.':
          expect.code.toMatch(/trapz|trapezoid|simpson|quad\(/),
        ...showsNothing(expect),
      }
    },
  }),
  skill: ({ method }) =>
    method === 'left' || method === 'right'
      ? 'numerical/integration'
      : `numerical/integration/${method}`,
  name: 'numerical/NumericalIntegral',
})
