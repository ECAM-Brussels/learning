// Generated from AutomaticDifferentiation.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { range } from 'es-toolkit'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { dualMistakes, printsInsteadOfReturning } from '../python/mistakes'
/**
 * Asks for the derivative of `expr` at `a` with dual numbers, in Python;
 * with `check`, then the same derivative by hand (`DerivativeAtPoint`).
 *
 * @example
 * <DiffAtPoint expr="\cos(x^3)" a={2} />
 */
export const DiffAtPoint = $createDerivedStep(PythonCode, {
schema: { expr: 'expr', a: 'number', check: v.optional(v.boolean()) },
name: "numerical/AutomaticDifferentiation/DiffAtPoint",
skill: "numerical/automatic-differentiation/dual-numbers",
data: (scope) => {
return ({
math: true,
prompt: <>
<p>Calculez la dérivée de {$tex`\displaystyle f(x) = ${scope.expr}`} en {$tex`\displaystyle x = ${scope.a}`} avec la <strong>dérivation automatique</strong>.</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Epsilon est utilisé`]: code.toMatch(/epsilon/),
[`\`.dual\` est utilisé`]: code.toMatch(/\.dual/),
[`Le résultat final est correct`]: expect.output().toEqualThatOf(`import numpy as np

def f(x):
    return ${scope.expr.python()}

f(${scope.a} + epsilon).dual`),
}
},
mistakes: (code) => ({
...{ ...dualMistakes(code), },
[`\`.real\` donne f(a), la partie réelle : la dérivée est la partie \`.dual\`.`]: code.toMatch(/\.real\b/),
[`\`f(a + epsilon)\` est un nombre dual, dont la dérivée est la partie \`.dual\`.`]: code.toSatisfy((text) => text.includes('epsilon') && !text.includes('.dual')),
}),
})
},
children: (ctx) => {
const scope = ctx.data
return (<>
{(scope.check) ? <><p>Vérifions que cela correspond au résultat théorique.</p>
<DerivativeAtPoint f={scope.expr} x={scope.a} />
</> : null}
</>)
},
})
/** Asks for `diff2(x)`, the second derivative of `f`, with two dual numbers, `epsilon` and `delta`. */
export const SecondDerivative = $createDerivedStep(PythonCode, {
schema: { f: 'expr' },
name: "numerical/AutomaticDifferentiation/SecondDerivative",
skill: "numerical/automatic-differentiation/second-derivative",
data: (scope) => {
$checkModuleName<typeof scope>()('range')
return ({
math: true,
prompt: <>
<p>Définissez la fonction <code>diff2(x)</code> qui correspond à la dérivée seconde de {$tex`f(x) = ${scope.f}`}, calculée avec la dérivation automatique.</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Le code utilise epsilon`]: code.toMatch(/epsilon/),
[`Le code utilise delta`]: code.toMatch(/delta/),
[`Le code utilise la dérivation automatique`]: code.toMatch(/dual/),
...Object.fromEntries((range(-5, 6)).flatMap((n) => ((scope) => [
[`diff2(${scope.n}) est correct`, expect.with(`diff2(${scope.n})`).result().toEqualThatOf(`import numpy as np

def f(x):
    return ${scope.f.python()}

f(${scope.n} + epsilon + delta).dual.dual`)],
])($flatScope({ n }, scope)))),
}
},
mistakes: (code) => ({
...{ ...printsInsteadOfReturning(code), ...dualMistakes(code), },
[`Dériver deux fois demande deux nombres duaux distincts : \`x + epsilon + delta\`, car \`epsilon * epsilon\` vaut 0.`]: code.not.toMatch(/delta/),
[`\`.dual\` une seule fois donne encore un nombre dual : la dérivée seconde est la partie \`.dual.dual\`.`]: code.toSatisfy((text) => text.includes('.dual') && !/\.dual\s*\.dual/.test(text)),
}),
})
},
})
