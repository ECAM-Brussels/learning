// Generated from DifferentialQuotient.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { ExerciseOptions } from '@learning/core'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { PythonCode } from '../python/Code'
import {
  DifferentialQuotientData,
  quotients,
  translations,
  wrongQuotients,
} from './DifferentialQuotient.helpers'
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
