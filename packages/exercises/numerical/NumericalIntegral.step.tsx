// Generated from NumericalIntegral.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '../python/Code'
import { evaluated, listOtherMethods, NumericalIntegralData, sum } from './NumericalIntegral.helpers'
/** A sum of `n` rectangles, or of another method's terms, that approaches the integral of `f` on `[a, b]`, or its average. */
export const NumericalIntegral = $createDerivedStep(PythonCode, {
schema: NumericalIntegralData,
name: "numerical/NumericalIntegral",
skill: (scope) => ((scope.method === 'left' || scope.method === 'right' ? 'numerical/integration' : `numerical/integration/${scope.method}`)),
data: (scope) => {
$checkModuleName<typeof scope>()('sum')
$checkModuleName<typeof scope>()('listOtherMethods')
$checkModuleName<typeof scope>()('evaluated')
return ({
prompt: scope.prompt,
tests: (expect, code = expect.code) => {
const $given = `import numpy as np

def f(x):
  return ${scope.f.python()}`
return {
[`Contient "sum"`]: code.toMatch(/sum/),
[`Contient "linspace"`]: code.toMatch(/linspace/),
[`Le résultat est correct`]: expect.output().toEqualThatOf(`${sum({ a: scope.a, b: scope.b, average: scope.average }, scope.n, scope.method)}`, { given: $given, error: 1e-10, mistakes: {
[`\`np.linspace(a, b, ${scope.n})\` donne ${scope.n} points, donc ${scope.n - 1} intervalles : pour ${scope.n} intervalles, il faut ${scope.n + 1} points.`]: `${sum({ a: scope.a, b: scope.b, average: scope.average }, scope.n - 1, scope.method)}`,
...Object.fromEntries((listOtherMethods(scope.method)).flatMap((other) => ((scope) => [
[`Ta somme évalue f sur ${evaluated[scope.other]} : l’énoncé demande ${evaluated[scope.method]}.`, `${sum({ a: scope.a, b: scope.b, average: scope.average }, scope.n, scope.other)}`],
])($flatScope({ other }, scope)))),
[`Il manque la largeur des intervalles : chaque terme de la somme est l’aire d’un rectangle, sa hauteur fois \`dx\`.`]: `${sum({ a: scope.a, b: scope.b, average: scope.average }, scope.n, scope.method, '1')}`,
...((scope.average) ? {
[`Tu donnes l’aire sous la courbe : la valeur moyenne la divise par la longueur de l’intervalle.`]: `${sum({ a: scope.a, b: scope.b, average: false }, scope.n, scope.method)}`,
} : {}),
} }),
}
},
mistakes: (code) => ({
[`Calcule la somme toi-même, avec \`np.sum\` : l’exercice t’apprend la méthode que cette fonction de NumPy ou SciPy cache.`]: code.toMatch(/trapz|trapezoid|simpson|quad\(/),
}),
})
},
})
