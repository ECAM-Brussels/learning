// Generated from NumericalIntegral.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/** Where each method evaluates the function on an interval `[x ; x + dx]`, in Python: `midpoint` is `f(x + dx / 2)`. */
const methods = {
  left: 'f(x)',
  right: 'f(x + dx)',
  midpoint: 'f(x + dx / 2)',
  trapezoid: '(f(x) + f(x + dx)) / 2',
  simpson: '(f(x) + 4 * f(x + dx / 2) + f(x + dx)) / 6',
}

/** Where each method evaluates the function, as the coach names it: « les points milieux » for `midpoint`. */
export const evaluated = {
  left: 'les bornes gauches',
  right: 'les bornes droites',
  midpoint: 'les points milieux',
  trapezoid: 'la moyenne des deux bornes, la règle des trapèzes',
  simpson: 'la règle de Simpson',
}

type Method = keyof typeof methods

/** The other methods, which a student may use instead of the one asked, as a mistake; never Simpson's rule. */
export const listOtherMethods = (method: Method) =>
  (['left', 'right', 'midpoint', 'trapezoid'] as const).filter((other) => other !== method)

/**
 * The Python of the integral computed by a method with `n` intervals, once `f` is defined, for the model answer and the mistakes;
 * with `average`, divided by the length of the interval: the mean value of the function.
 */
export const sum = (
  data: { a: number; b: number; average: boolean },
  n: number,
  method: Method,
  dx = 'dx',
) =>
  dedent /* python */ `
    x, dx = np.linspace(${data.a}, ${data.b}, ${n}, endpoint=False, retstep=True)
    y = ${methods[method]}
    np.sum(y * ${dx}) ${data.average ? `/ (${data.b - data.a})` : ``}
  `

/**
 * What a page gives this exercise: the question, the function, the interval, the number of intervals and the method,
 * `<NumericalIntegral prompt={…} f="x^2" a={0} b={1} n={10} method="midpoint" />`, which asks for the Python that computes it.
 */
export const NumericalIntegralData = {
  /** The question, as the page writes it. */
  prompt: 'jsx',
  /** Whether the mean value is asked, the integral divided by the length of the interval, rather than the integral. */
  average: v.optional(v.boolean(), false),
  /** The function of `x`, such as `x^2`. */
  f: 'expr',
  /** The interval `[a ; b]`. */
  a: 'number',
  b: 'number',
  /** The number of intervals. */
  n: 'number',
  /** The method: `left`, `right`, `midpoint`, `trapezoid` or `simpson`. */
  method: v.union([
    v.literal('left'),
    v.literal('right'),
    v.literal('midpoint'),
    v.literal('trapezoid'),
    v.literal('simpson'),
  ]),
} as const
// end of helpers
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { dedent } from 'es-toolkit'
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
