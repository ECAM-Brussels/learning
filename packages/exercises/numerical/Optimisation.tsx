import { createDerivedStep, tex } from '@learning/core'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'

export const Optimisation = createDerivedStep(PythonCode, {
  schema: {
    f: 'expr',
    error: 'expr',
    method: v.optional(v.union([v.literal('newton'), v.literal('gradient')]), 'newton'),
  },
  data: (props) => ({
    math: true,
    mode: 'manual' as const,
    prompt: (
      <>
        <p>
          À l'aide de la{' '}
          {props.method === 'newton' ? 'méthode de Newton-Raphson' : 'descente de gradient'},
          trouvez une approximation du minimum de la fonction {tex.display`f(x) = ${props.f}`} Comme
          condition d'arrêt, utilisez {tex`|f'(x)| \leq ${props.error}`}.
        </p>
        <p>Vous pouvez choisir n'importe quel point de départ.</p>
      </>
    ),
    tests: (expect) => ({
      "La condition d'arrêt est respectée": expect.result().toSatisfy((x) =>
        props.f
          .diff('x', x)
          .abs()
          .leq(props.error)
          .then((ok) => ok === true),
      ),
      'Le code emploie une boucle while': expect.code.toUse('while'),
      'Le code emploie la dérivée première': expect.code.toMatch(/epsilon/),
      'Le code emploie .dual pour dériver': expect.code.toMatch(/\.dual/),
      ...(props.method === 'newton'
        ? {
            'Le code emploie la dérivée seconde': expect.code.toMatch(/delta/),
          }
        : {
            "Le code n'emploie pas la dérivée seconde": expect.code.not.toMatch(/delta/),
          }),
    }),
  }),
  skill: (data) =>
    data.method === 'gradient'
      ? 'numerical/optimisation/gradient-descent'
      : 'numerical/optimisation/newton-raphson',
  name: 'numerical/Optimisation',
})
