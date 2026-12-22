import { createDerivedStep, schemas, tex } from '@learning/core'
import { dedent } from 'es-toolkit/string'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'

/** The model answer, `n` iterations of `step`, which is right when it is `x - f(x) / f'(x)`. */
const iterate = (f: string, x0: number, n: number, step = 'x - f(x) / f(x + epsilon).dual') =>
  dedent /* python */ `
    import numpy as np

    def f(x):
        return ${f}

    x = ${x0}
    for _ in range(${n}):
        x = ${step}

    x
  `

export const NewtonRaphson = createDerivedStep(PythonCode, {
  schema: {
    expr: 'expr',
    x0: 'number',
    n: 'number',
    loop: v.optional(v.boolean(), true),
    prompt: v.optional(schemas.jsx),
  },
  data: (props) => ({
    math: true,
    prompt: props.prompt ?? (
      <p>
        Appliquez {props.n} itération{props.n > 1 ? 's' : ''} de la méthode de Newton-Raphson à la
        fonction {tex`f(x) = ${props.expr}`} en partant de {tex`x = ${props.x0}`}.
      </p>
    ),
    tests: (expect) => ({
      "Le code s'exécute sans erreur": expect.not().toError(),
      'Le code utilise epsilon': expect.code.toMatch(/epsilon/),
      'Le code utilise la dérivation automatique': expect.code.toMatch(/\.dual/),
      ...(props.loop && props.n > 1
        ? {
            'Le code utilise une boucle': expect.code.toUse('for'),
            "Le nombre d'itérations est correct": expect.code.toMatch(
              new RegExp(`range\\(${props.n}\\)`),
            ),
          }
        : {}),
      'Le résultat final est correct': expect
        .output()
        .toEqualThatOf(iterate(props.expr.python(), props.x0, props.n), {
          mistakes: {
            ...(props.n > 1
              ? {
                  'Chaque itération part du x que la précédente a trouvé\u00a0: ton code repart chaque fois de x₀.':
                    iterate(props.expr.python(), props.x0, 1),
                }
              : {}),
            ...(props.n > 2
              ? {
                  [`Ton code fait une itération de moins que les ${props.n} demandées\u00a0: \`range(${props.n})\` en fait exactement ${props.n}.`]:
                    iterate(props.expr.python(), props.x0, props.n - 1),
                }
              : {}),
            [`Ton code fait une itération de plus que ${props.n === 1 ? 'celle demandée' : `les ${props.n} demandées`}\u00a0: compte combien de fois x change.`]:
              iterate(props.expr.python(), props.x0, props.n + 1),
            'La méthode soustrait `f(x) / f′(x)` à x\u00a0: vérifie le signe.': iterate(
              props.expr.python(),
              props.x0,
              props.n,
              'x + f(x) / f(x + epsilon).dual',
            ),
            'C’est `f(x) / f′(x)` que la méthode soustrait à x, pas son inverse.': iterate(
              props.expr.python(),
              props.x0,
              props.n,
              'x - f(x + epsilon).dual / f(x)',
            ),
          },
        }),
    }),
    mistakes: (code) =>
      props.loop && props.n > 1
        ? {
            [`L’énoncé demande ${props.n} itérations\u00a0: écris \`range(${props.n})\`.`]:
              code.toSatisfy((text) =>
                [...text.matchAll(/range\(\s*(\d+)\s*\)/g)].some(([, k]) => Number(k) !== props.n),
              ),
          }
        : {},
  }),
  skill: 'numerical/newton-raphson',
  name: 'numerical/NewtonRaphson',
})
