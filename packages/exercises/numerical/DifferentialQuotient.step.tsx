// Generated from DifferentialQuotient.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/** Each quotient as the model answer computes it, in Python, at `x`: `forward` is `(f(x + h) - f(x)) / h`. */
export const quotients = {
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

/**
 * What students compute instead of the quotient asked, each with what the coach says:
 * another quotient, the division by `h` forgotten, the brackets forgotten, and for the central one, `h` rather than `2 * h`.
 */
export const wrongQuotients = (type: keyof typeof quotients) => ({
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
    quotients[type].replaceAll(/(?:^\()|(?:\)(?= \/))/g, ''),
})

/** How the coach names each quotient, « le quotient avant », « arrière » or « central ». */
export const translations = {
  forward: 'avant',
  backward: 'arrière',
  central: 'centrale',
  undefined: '',
} as const

/**
 * What a page gives this exercise: the function, the point, the step and the quotient,
 * `<DifferentialQuotient f="x^2" x="1" h="0.1" type="central" />`, which asks for the Python that computes it.
 */
export const DifferentialQuotientData = {
  /** The function of `x`, such as `x^2`. */
  f: 'expr',
  /** The point, such as `1`. */
  x: 'expr',
  /** The step, such as `0.1`. */
  h: 'expr',
  /** `'forward'` (the default), `'backward'` or `'central'`. */
  type: v.optional(v.union([v.literal('forward'), v.literal('backward'), v.literal('central')])),
} as const
// end of helpers
import * as v from 'valibot'
import { ExerciseOptions } from '@learning/core'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { PythonCode } from '../python/Code'
/**
 * Asks to compute a difference quotient with Python:
 * forward, backward or central, for a function, a point and a step.
 * The answer, printed or on the last line, must be the very float Python computes.
 * Once right, the theoretical derivative is asked, with `DerivativeAtPoint`.
 *
 * @example
 * <DifferentialQuotient id="quotient" f="\sin x" x="1" h="0.01" type="central" />
 */
export const DifferentialQuotient = $createDerivedStep(PythonCode, {
schema: DifferentialQuotientData,
name: "numerical/DifferentialQuotient",
skill: "numerical/finite-differences/difference-quotient",
data: (scope) => {
$checkModuleName<typeof scope>()('quotients')
$checkModuleName<typeof scope>()('wrongQuotients')
$checkModuleName<typeof scope>()('translations')
return ((scope) => ((scope) => ({
prompt: <>
<p>Avec l'aide de Python, calculez le <em>quotient différentiel {scope.kindWord}</em> de {$tex`f(x) = ${scope.f}`} en {$tex`a = ${scope.x}`} avec un pas {$tex`h = ${scope.h}`}.</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`La valeur finale est correcte`]: expect.output().toEqualThatOf(`${quotients[scope.kind]}`, { given: `import numpy as np
f = lambda x: ${scope.f.python()}
x = ${scope.x.python()}
h = ${scope.h.python()}`, error: 0, mistakes: {
...wrongQuotients(scope.kind),
} }),
}
},
}))($flatScope({ kindWord: translations[scope.type ?? 'undefined'] }, scope)))($flatScope({ kind: scope.type ?? 'forward' }, scope))
},
children: (ctx) => {
const scope = ctx.data
return (<>
<ExerciseOptions allowResubmissions={false}>
      <p>Comparons cela au résultat théorique.</p>
      <DerivativeAtPoint f={scope.f} x={scope.x} />
    </ExerciseOptions>
</>)
},
})
