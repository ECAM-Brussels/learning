import { createDerivedStep, ExerciseOptions, tex } from '@learning/core'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { dedent } from 'es-toolkit/string'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { gives, showsNothing } from '../python/mistakes'

const quotients = {
  forward: '(f(x + h) - f(x)) / h',
  backward: '(f(x) - f(x - h)) / h',
  central: '(f(x + h) - f(x - h)) / (2 * h)',
}

/** Each quotient as the prompt writes it, at `a`. */
const formulas = {
  forward: '(f(a + h) - f(a)) / h',
  backward: '(f(a) - f(a - h)) / h',
  central: '(f(a + h) - f(a - h)) / (2 * h)',
}

/** What students compute instead of the quotient asked. */
const wrongQuotients = (type: keyof typeof quotients) => ({
  ...Object.fromEntries(
    (['forward', 'backward', 'central'] as const)
      .filter((other) => other !== type)
      .map((other) => [
        `Tu as calculé le quotient ${translations[other]}\u00a0: le quotient ${translations[type]} est \`${formulas[type]}\`.`,
        quotients[other],
      ]),
  ),
  ...(type === 'central'
    ? {
        'Le quotient central divise par `2 * h`, la distance entre `a - h` et `a + h`.':
          '(f(x + h) - f(x - h)) / h',
        'Sans parenthèses, `/ 2 * h` divise par 2 puis multiplie par `h`\u00a0: écris `/ (2 * h)`.':
          '(f(x + h) - f(x - h)) / 2 * h',
      }
    : {}),
  'Il manque la division par `h`\u00a0: le quotient divise la différence des images par le pas.':
    quotients[type].replace(/ \/ .*$/, ''),
  'Sans parenthèses, `/` ne divise que le dernier terme\u00a0: mets la différence entre parenthèses avant de la diviser.':
    quotients[type].replaceAll(/^\(|\)(?= \/)/g, ''),
})

const translations = {
  forward: 'avant',
  backward: 'arrière',
  central: 'centrale',
  undefined: '',
} as const

/**
 * Asks to compute a difference quotient with Python:
 * forward, backward or central, for a function, a point and a step.
 * The answer, printed or on the last line, must be the very float Python computes.
 * Once right, the theoretical derivative is asked, with `DerivativeAtPoint`.
 *
 * @example
 * <DifferentialQuotient id="quotient" f="\sin x" x="1" h="0.01" type="central" />
 */
export const DifferentialQuotient = createDerivedStep(PythonCode, {
  schema: {
    /** The function of `x`, in LaTeX. */
    f: 'expr',
    /** The point, in LaTeX. */
    x: 'expr',
    /** The step, in LaTeX. */
    h: 'expr',
    /** `'forward'` (the default), `'backward'` or `'central'`. */
    type: v.optional(v.union([v.literal('forward'), v.literal('backward'), v.literal('central')])),
  },
  data: (props) => ({
    prompt: (
      <>
        <p>
          Avec l'aide de Python, calculez le{' '}
          <em>quotient différentiel {translations[props.type ?? 'undefined']}</em> de{' '}
          {tex`f(x) = ${props.f}`} en {tex`a = ${props.x}`} avec un pas {tex`h = ${props.h}`}.
        </p>
      </>
    ),
    tests: (expect) => ({
      // The very float Python computes: the exercise shows how a small step loses precision.
      'La valeur finale est correcte': expect.output().toEqualThatOf(
        dedent /* python */ `
          import numpy as np
          f = lambda x: ${props.f.python()}
          x = ${props.x.python()}
          h = ${props.h.python()}
          ${quotients[props.type ?? 'forward']}
        `,
        0,
      ),
    }),
    mistakes: (expect) => {
      const program = (quotient: string) => dedent /* python */ `
        import numpy as np
        f = lambda x: ${props.f.python()}
        x = ${props.x.python()}
        h = ${props.h.python()}
        ${quotient}
      `
      const right = program(quotients[props.type ?? 'forward'])
      return {
        ...Object.fromEntries(
          Object.entries(wrongQuotients(props.type ?? 'forward')).map(([text, quotient]) => [
            text,
            gives(expect, program(quotient), undefined, right),
          ]),
        ),
        ...showsNothing(expect),
      }
    },
  }),
  skill: 'numerical/finite-differences/difference-quotient',
  children: (ctx) => (
    <ExerciseOptions allowResubmissions={false}>
      <p>Comparons cela au résultat théorique.</p>
      <DerivativeAtPoint f={ctx.data.f} x={ctx.data.x} />
    </ExerciseOptions>
  ),
  name: 'numerical/DifferentialQuotient',
})
