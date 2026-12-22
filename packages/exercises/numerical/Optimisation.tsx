import { createDerivedStep, tex } from '@learning/core'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { all, showsNothing, stripLiterals } from '../python/mistakes'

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
      // The value printed counts too, when it is a number.
      "La condition d'arrêt est respectée": expect.output().toSatisfy(
        (x) =>
          /^\s*-?\d+(\.\d*)?(e[-+]?\d+)?\s*$/i.test(x) &&
          props.f
            .diff('x', x.trim())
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
    mistakes: (expect) => {
      const code = (test: RegExp) => expect.code.toSatisfy((code) => test.test(stripLiterals(code)))
      return {
        'La condition d’arrêt porte sur f′(x)\u00a0: au minimum, c’est la dérivée qui s’annule, pas f.':
          code(/abs\(\s*f\(\s*x\s*\)\s*\)/),
        'Sans valeur absolue, la boucle s’arrête dès que f′(x) devient négative\u00a0: compare `abs(…)` à la tolérance.':
          code(/^(?![\s\S]*\b(abs|fabs|absolute)\s*\()/),
        ...(props.method === 'newton'
          ? {
              'Tu cherches où f s’annule\u00a0: le minimum est là où f′ s’annule, donc la méthode divise f′(x) par f″(x).':
                code(/\bf\(\s*x\s*\)\s*\/(?!\/)/),
            }
          : {
              'Ta boucle ne s’arrête pas\u00a0: avec un pas trop grand, x oscille sans approcher du minimum. Essaie un pas plus petit, comme `0.1`.':
                expect.error().toMatch(/arrêté après/),
            }),
        'Ta suite s’éloigne du minimum au lieu d’en approcher, jusqu’à l’infini\u00a0: vérifie le signe de la mise à jour de x.':
          all(expect.not().toError(), expect.output().toMatch(/nan|inf/i)),
        ...showsNothing(expect),
      }
    },
  }),
  skill: (data) =>
    data.method === 'gradient'
      ? 'numerical/optimisation/gradient-descent'
      : 'numerical/optimisation/newton-raphson',
  name: 'numerical/Optimisation',
})
