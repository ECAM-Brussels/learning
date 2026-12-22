import { createDerivedStep, tex } from '@learning/core'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { range } from 'es-toolkit'
import { dedent } from 'es-toolkit/string'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'

export const DiffAtPoint = createDerivedStep(PythonCode, {
  schema: { expr: 'expr', a: 'number', check: v.optional(v.boolean()) },
  data: (props) => ({
    math: true,
    prompt: (
      <p>
        Calculez la dérivée de {tex`\displaystyle f(x) = ${props.expr}`} en{' '}
        {tex`\displaystyle x = ${props.a}`} avec la <strong>dérivation automatique</strong>.
      </p>
    ),
    tests: (expect) => ({
      'Epsilon est utilisé': expect.code.toMatch(/epsilon/),
      '`.dual` est utilisé': expect.code.toMatch(/\.dual/),
      "Le code s'execute sans erreur": expect.not().toError(),
      'Le résultat final est correct': expect.output().toEqualThatOf(dedent /* python */ `
        import numpy as np

        def f(x):
            return ${props.expr.python()}
        
        f(${props.a} + epsilon).dual
      `),
    }),
  }),
  skill: 'numerical/automatic-differentiation/dual-numbers',
  children: (props) => (
    <Show when={props.data.check}>
      <p>Vérifions que cela correspond au résultat théorique.</p>
      <DerivativeAtPoint f={props.data.expr} x={props.data.a} />
    </Show>
  ),
  name: 'numerical/AutomaticDifferentiation/DiffAtPoint',
})

export const SecondDerivative = createDerivedStep(PythonCode, {
  schema: { f: 'expr' },
  data: (props) => ({
    math: true,
    prompt: (
      <>
        <p>
          Définissez la fonction <code>diff2(x)</code> qui correspond à la dérivée seconde de{' '}
          {tex`f(x) = ${props.f}`}, calculée avec la dérivation automatique.
        </p>
      </>
    ),
    tests: (expect) => ({
      'Le code utilise epsilon': expect.code.toMatch(/epsilon/),
      'Le code utilise delta': expect.code.toMatch(/delta/),
      'Le code utilise la dérivation automatique': expect.code.toMatch(/dual/),
      ...Object.fromEntries(
        range(-5, 6).map((n) => [
          `diff2(${n}) est correct`,
          expect.with(`diff2(${n})`).result().toEqualThatOf(dedent /* python */ `
          import numpy as np

          def f(x):
              return ${props.f.python()}

          f(${n} + epsilon + delta).dual.dual
        `),
        ]),
      ),
    }),
  }),
  skill: 'numerical/automatic-differentiation/second-derivative',
  name: 'numerical/AutomaticDifferentiation/SecondDerivative',
})
