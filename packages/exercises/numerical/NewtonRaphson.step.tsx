// Generated from NewtonRaphson.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * The Python of `n` iterations of Newton's method from `x0`, for the model answer and for the mistakes:
 * by default the right iteration, `x - f(x) / f'(x)`, the derivative computed with a dual number;
 * `step` another one, as a mistake writes it; `unrolled`, each iteration written out rather than in a loop, as a student who miscounts them does.
 */
export const iterate = (
  f: string,
  x0: number,
  n: number,
  { step = 'x - f(x) / f(x + epsilon).dual', unrolled = false } = {},
) => {
  const loop = unrolled
    ? Array.from({ length: n }, () => `x = ${step}`).join('\n')
    : dedent /* python */ `
        for _ in range(${n}):
            x = ${step}
      `
  return dedent /* python */ `
    import numpy as np

    def f(x):
        return ${f}

    x0 = ${x0}
    x = x0
    ${loop}

    x
  `
}
// end of helpers
import * as v from 'valibot'
import { schemas } from '@learning/core'
import { PythonCode } from '../python/Code'
import { dedent } from 'es-toolkit/string'
/** `n` iterations of Newton-Raphson's method on `expr` from `x0`, with dual numbers, in a loop unless `loop` is false. */
export const NewtonRaphson = $createDerivedStep(PythonCode, {
schema: { expr: 'expr', x0: 'number', n: 'number', loop: v.optional(v.boolean(), true), prompt: v.optional(schemas.jsx) },
name: "numerical/NewtonRaphson",
skill: "numerical/newton-raphson",
data: (scope) => {
$checkModuleName<typeof scope>()('iterate')
return ((scope) => ((scope) => ((scope) => ({
math: true,
prompt: <>
{(scope.prompt) ? <><>{scope.prompt}</>
</> : <><p>Appliquez {scope.n} itération{(scope.n > 1 ? 's' : '')} de la méthode de Newton-Raphson à la fonction {$tex`f(x) = ${scope.expr}`} en partant de {$tex`x = ${scope.x0}`}.</p>
</>}
</>,
tests: (expect, code = expect.code) => {
return {
[`Le code utilise epsilon`]: code.toMatch(/epsilon/),
[`Le code utilise la dérivation automatique`]: code.toMatch(/\.dual/),
...((scope.usesLoop) ? {
[`Le code utilise une boucle`]: code.toUse(`for`),
[`Le nombre d'itérations est correct`]: code.toMatch(new RegExp(`range\\(${scope.n}\\)`)),
} : {}),
[`Le résultat final est correct`]: expect.output().toEqualThatOf(`${iterate(scope.f, scope.x0, scope.n)}`, { mistakes: {
...((scope.n > 1) ? {
[`Chaque itération part du x que la précédente a trouvé : ton code repart chaque fois de x₀.`]: `${iterate(scope.f, scope.x0, scope.n, { step: 'x0 - f(x0) / f(x0 + epsilon).dual' })}`,
} : {}),
...((scope.writesEachIteration && scope.n > 2) ? {
[`Ton code fait une itération de moins que les ${scope.n} demandées : \`range(${scope.n})\` en fait exactement ${scope.n}.`]: `${iterate(scope.f, scope.x0, scope.n - 1, { unrolled: true })}`,
} : {}),
...((scope.writesEachIteration) ? {
[`Ton code fait une itération de plus que ${scope.n === 1 ? 'celle demandée' : `les ${scope.n} demandées`} : compte combien de fois x change.`]: `${iterate(scope.f, scope.x0, scope.n + 1, { unrolled: true })}`,
} : {}),
[`La méthode soustrait \`f(x) / f′(x)\` à x : vérifie le signe.`]: `${iterate(scope.f, scope.x0, scope.n, { step: 'x + f(x) / f(x + epsilon).dual' })}`,
[`C’est \`f(x) / f′(x)\` que la méthode soustrait à x, pas son inverse.`]: `${iterate(scope.f, scope.x0, scope.n, { step: 'x - f(x + epsilon).dual / f(x)' })}`,
} }),
}
},
mistakes: (code) => ({
...((scope.usesLoop) ? {
[`L’énoncé demande ${scope.n} itérations : écris \`range(${scope.n})\`.`]: code.toSatisfy((text) => [...text.matchAll(/range\(\s*(\d+)\s*\)/g)].some(([, k]) => Number(k) !== scope.n)),
} : {}),
}),
}))($flatScope({ writesEachIteration: !scope.usesLoop }, scope)))($flatScope({ usesLoop: scope.loop && scope.n > 1 }, scope)))($flatScope({ f: scope.expr.python() }, scope))
},
})
