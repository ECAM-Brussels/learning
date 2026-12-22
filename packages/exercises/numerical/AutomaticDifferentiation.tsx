import { createDerivedStep, tex } from '@learning/core'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { range } from 'es-toolkit'
import { dedent } from 'es-toolkit/string'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { dualMistakes, printsInsteadOfReturning } from '../python/mistakes'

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
      'Le résultat final est correct': expect.output().toEqualThatOf(
        dedent /* python */ `
          import numpy as np

          def f(x):
              return ${props.expr.python()}

          f(${props.a} + epsilon).dual
        `,
        {
          mistakes: {
            '`.real` donne f(a), la partie réelle\u00a0: la dérivée est la partie `.dual`.': dedent /* python */ `
              import numpy as np

              def f(x):
                  return ${props.expr.python()}

              f(${props.a})
            `,
          },
        },
      ),
    }),
    mistakes: (code) => ({
      ...dualMistakes(code),
      '`f(a + epsilon)` est un nombre dual, dont la dérivée est la partie `.dual`.': code.toSatisfy(
        (text) => text.includes('epsilon') && !text.includes('.dual'),
      ),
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
    mistakes: (code) => ({
      ...printsInsteadOfReturning(code),
      ...dualMistakes(code),
      'Dériver deux fois demande deux nombres duaux distincts\u00a0: `x + epsilon + delta`, car `epsilon * epsilon` vaut 0.':
        code.not.toMatch(/delta/),
      '`.dual` une seule fois donne encore un nombre dual\u00a0: la dérivée seconde est la partie `.dual.dual`.':
        code.toSatisfy((text) => text.includes('.dual') && !/\.dual\s*\.dual/.test(text)),
    }),
  }),
  skill: 'numerical/automatic-differentiation/second-derivative',
  name: 'numerical/AutomaticDifferentiation/SecondDerivative',
})
