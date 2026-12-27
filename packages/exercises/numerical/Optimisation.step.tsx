// Generated from Optimisation.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/** Whether the student's code gives a number where the derivative of the function is close enough to 0, within `error`: a minimum found. */
export const stopsWithin = (f: Expression<'output'>, error: Expression<'output'>) => (x: string) =>
  /^\s*-?\d+(\.\d*)?(e[-+]?\d+)?\s*$/i.test(x) &&
  f
    .diff('x', x.trim())
    .abs()
    .leq(error)
    .then((ok) => ok === true)

/** Whether the student's code gives no number (`nan` or `inf`), as when the sequence goes away from the minimum. */
export const diverges = (x: string) => /nan|inf/i.test(x)
// end of helpers
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { type Expression } from '@learning/core'
/** An approximation of the minimum of `f`, by Newton-Raphson's method or a gradient descent, with dual numbers. */
export const Optimisation = $createDerivedStep(PythonCode, {
schema: { f: 'expr', error: 'expr', method: v.optional(v.union([v.literal('newton'), v.literal('gradient')]), 'newton') },
name: "numerical/Optimisation",
skill: (scope) => ((scope.method === 'gradient' ? 'numerical/optimisation/gradient-descent' : 'numerical/optimisation/newton-raphson')),
data: (scope) => {
$checkModuleName<typeof scope>()('stopsWithin')
$checkModuleName<typeof scope>()('diverges')
return ({
math: true,
mode: 'manual' as const,
prompt: <>
<p>À l'aide de la {(scope.method === 'newton' ? 'méthode de Newton-Raphson' : 'descente de gradient')}, trouvez une approximation du minimum de la fonction {$tex.display`f(x) = ${scope.f}`} Comme condition d'arrêt, utilisez {$tex`|f'(x)| \leq ${scope.error}`}.</p>
<p>Vous pouvez choisir n'importe quel point de départ.</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`La condition d'arrêt est respectée`]: expect.output().toSatisfy(stopsWithin(scope.f, scope.error), {
      mistakes: {
        'Ta suite s’éloigne du minimum au lieu d’en approcher, jusqu’à l’infini : vérifie le signe de la mise à jour de x.': diverges,
      },
    }),
[`Le code emploie une boucle while`]: code.toUse(`while`),
[`Le code emploie la dérivée première`]: code.toMatch(/epsilon/),
[`Le code emploie .dual pour dériver`]: code.toMatch(/\.dual/),
...((scope.method === 'newton') ? {
[`Le code emploie la dérivée seconde`]: code.toMatch(/delta/),
} : {
[`Le code n'emploie pas la dérivée seconde`]: code.not.toMatch(/delta/),
}),
}
},
mistakes: (code) => ({
[`La condition d’arrêt porte sur f′(x) : au minimum, c’est la dérivée qui s’annule, pas f.`]: code.toMatch(/abs\(\s*f\(\s*x\s*\)\s*\)/),
[`Sans valeur absolue, la boucle s’arrête dès que f′(x) devient négative : compare \`abs(…)\` à la tolérance.`]: code.toMatch(/^(?![\s\S]*\b(abs|fabs|absolute)\s*\()/),
...((scope.method === 'newton') ? {
[`Tu cherches où f s’annule : le minimum est là où f′ s’annule, donc la méthode divise f′(x) par f″(x).`]: code.toMatch(/\bf\(\s*x\s*\)\s*\/(?!\/)/),
} : {}),
}),
})
},
})
