import { createDerivedStep, schemas, tex } from '@learning/core'
import { dedent } from 'es-toolkit/string'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'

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
      'Le résultat final est correct': expect.output().toEqualThatOf(dedent /* python */ `
        import numpy as np

        def f(x):
            return ${props.expr.python()}

        x = ${props.x0}
        for _ in range(${props.n}):
            x = x - f(x) / f(x + epsilon).dual

        x
      `),
    }),
  }),
  skill: 'numerical/newton-raphson',
  name: 'numerical/NewtonRaphson',
})
