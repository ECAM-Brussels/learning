import { createDerivedStep } from '@learning/core'
import { dedent } from 'es-toolkit'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'

const methods = {
  left: 'f(x)',
  right: 'f(x + dx)',
  midpoint: 'f(x + dx / 2)',
  trapezoid: '(f(x) + f(x + dx)) / 2',
  simpson: '(f(x) + 4 * f(x + dx / 2) + f(x + dx)) / 6',
}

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
      'Le résultat est correct': expect.output().toEqualThatOf(
        dedent /* python */ `
        import numpy as np

        def f(x):
          return ${props.f.python()}

        x, dx = np.linspace(${props.a}, ${props.b}, ${props.n}, endpoint=False, retstep=True)
        y = ${methods[props.method]}
        np.sum(y * dx) ${props.average ? `/ (${props.b - props.a})` : ``}
      `,
        1e-10,
      ),
    }),
  }),
  skill: ({ method }) =>
    method === 'left' || method === 'right'
      ? 'numerical/integration'
      : `numerical/integration/${method}`,
  name: 'numerical/NumericalIntegral',
})
