// Generated from Pythagoras.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { MultipleChoice, tex } from '@learning/core'
import * as v from 'valibot'
import { PythagorasWater } from './PythagorasWater'
import { sameTriangle, withNames } from './RightTriangle'
import { OppositeSide } from './TrigonometricRatios'
import {
  NegativeHint,
  PythagorasData,
  PythagorasEquationData,
  SquareHint,
  TriangleOf,
  computeLength,
  computeSquare,
  equationInput,
  markHypotenuse,
  relation,
  relations,
  sizeCheck,
  squareFormulas,
  withOtherOperation,
  withoutSquares,
  wroteRelation,
} from './Pythagoras.helpers'
/**
 * Asks for the square of the missing side of a right triangle, given as for `Pythagoras`,
 * the theorem written in the names of its sides above its figure, to put the lengths in.
 * After a wrong answer, it shows the calculation, then what follows the step:
 * the remediation goes on with the side itself.
 * A step of `Pythagoras`'s remediation.
 *
 * @example
 * <PythagorasSquare a="3" b="4" names="pqr" />
 */
export const PythagorasSquare = $createStep({
schema: { data: PythagorasData, inputs: { attempt: 'exact' } },
name: "math/geometry/Pythagoras/PythagorasSquare",
skill: "geometry/pythagoras",
compute: (v) => v.asked('missingSide', (scope) => {
const missingSide = scope.sides[scope.missing]
return missingSide
}).asked('square', (scope) => {
const square = computeSquare(scope)
return square
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Dans ce triangle, {$tex`${withNames(relations.right, scope.sides)}`}. Que vaut {$tex`${scope.missingSide}^2`}{'\u202f'}?</p>
<TriangleOf triangle={scope} />
<$Attempt>{$tex`${scope.missingSide}^2 =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
guides: [
{ name: 'calculation', steps: (g) => g.say((scope) => <>{(tex.steps([`${scope.missingSide}^2`, withNames(squareFormulas[scope.missing], scope.sides), ...scope.square.steps()]))}</>).moveOn(), examples: [{ a: '3', b: '4', attempt: '49' }, ] }, 
],
}),
migrations: [({ data, state: { square, ...state } }) => ({ data, state: { ...state, attempt: square } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkAlias<typeof scope>()('triangle')
$checkModuleName<typeof scope>()('computeSquare')
$checkModuleName<typeof scope>()('withNames')
$checkModuleName<typeof scope>()('relations')
$checkModuleName<typeof scope>()('tex')
$checkModuleName<typeof scope>()('squareFormulas')
return (scope.attempt.isEqual(scope.square)
)
},
})
/**
 * Asks for the theorem of Pythagoras in a right triangle whose sides are named by letters (`names`),
 * as an equation in their names: `c^2 = a^2 + b^2`, rearranged or with the known lengths, `3^2 + 4^2 = c^2`.
 * After the hypotenuse misplaced, a hint to look at the figure, then once more,
 * which side is opposite the right angle (`OppositeSide`);
 * after any other wrong equation, the demonstration with water (`PythagorasWater`), the meaning of the theorem.
 * Then the equation is asked again.
 * A step of `Pythagoras`'s remediation.
 *
 * @example
 * <PythagorasEquation a="3" b="4" names="pqr" />
 */
export const PythagorasEquation = $createStep({
schema: { data: PythagorasEquationData, inputs: { attempt: equationInput } },
name: "math/geometry/Pythagoras/PythagorasEquation",
skill: "geometry/pythagoras",
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Écris le théorème de Pythagore dans ce triangle.</p>
<TriangleOf triangle={scope} />
<$Attempt>{scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attempt: relation(scope, relations.right) }),
correctExamples: [{ a: '3', b: '4', names: 'pqr', attempt: '3^2 + 4^2 = r^2', }, ],
ask: (scope) => <>Tu avais d'abord écrit {$tex`${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'hypotenuse', when: async (scope) => (
        (await wroteRelation(scope, relations.hypotenuseA)) || (await wroteRelation(scope, relations.hypotenuseB))), hint: (scope) => <>Regarde bien la figure{'\u00a0'}: quel côté est opposé à l'angle droit{'\u202f'}?</>, choice: (scope) => <>J'ai pris un côté de l'angle droit pour l'hypoténuse</>, tip: (scope) => <>{markHypotenuse}</>, steps: (g) => g.ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })).say((scope) => <>{$tex`${scope.sides.c}`} est l'hypoténuse{'\u00a0'}: écris à nouveau le théorème.</>), examples: [{ a: '3', b: '4', names: 'pqr', attempt: 'p^2 = q^2 + r^2', }, ] }, 
],
guides: [
{ name: 'water', steps: (g) => g.say((scope) => <>Clique sur «{'\u00a0'}Verser{'\u00a0'}» et regarde où va l'eau.</>).show((scope) => <><PythagorasWater a={scope.a} b={scope.b} c={scope.c} sides={scope.sides} /></>).say((scope) => <>Écris maintenant le théorème à nouveau.</>), examples: [{ a: '3', b: '4', names: 'pqr', attempt: 'r = p + q', }, ] }, 
],
}),
migrations: [({ data, state: { equation, ...state } }) => ({ data, state: { ...state, attempt: equation } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkAlias<typeof scope>()('triangle')
$checkModuleName<typeof scope>()('relation')
$checkModuleName<typeof scope>()('relations')
$checkModuleName<typeof scope>()('wroteRelation')
$checkModuleName<typeof scope>()('markHypotenuse')
return (
    [
      scope.attempt.unknowns().includes(scope.sides[scope.missing]),
      wroteRelation(scope, relations.right),
    ]
)
},
})
/**
 * Asks which equation the theorem of Pythagoras gives in a right triangle, among those frequent mistakes write:
 * for a triangle whose sides can't be typed, named by its vertices, `AB`.
 * After a wrong choice, the coach gives the right one, then what follows, without asking again.
 * A step of `Pythagoras`'s remediation.
 *
 * @example
 * <PythagorasTheorem a="3" b="4" vertices="ABC" />
 */
export const PythagorasTheorem = $createDerivedStep(MultipleChoice, {
schema: PythagorasData,
name: "math/geometry/Pythagoras/PythagorasTheorem",
data: (scope) => {
$checkAlias<typeof scope>()('triangle')
$checkModuleName<typeof scope>()('tex')
$checkModuleName<typeof scope>()('withNames')
$checkModuleName<typeof scope>()('relations')
return ({
prompt: <>
<p>Quelle égalité le théorème de Pythagore donne-t-il dans ce triangle{'\u202f'}?</p>
<TriangleOf triangle={scope} />
</>,
choices: 
    {
      right: tex`${withNames(relations.right, scope.sides)}`,
      hypotenuseA: tex`${withNames(relations.hypotenuseA, scope.sides)}`,
      hypotenuseB: tex`${withNames(relations.hypotenuseB, scope.sides)}`,
      lengths: tex`${withNames(relations.lengths, scope.sides)}`,
    },
answer: 'right' as const,
shuffle: true,
})
},
feedback: $feedback({
guides: [
{ name: 'theorem', steps: (g) => g.say((scope) => <>C'est {$tex`${withNames(relations.right, scope.sides)}`}{'\u00a0'}: le carré de l'hypoténuse {$tex`${scope.sides.c}`}, opposée à l'angle droit, est la somme des carrés des deux autres côtés.</>).moveOn(), examples: [{ a: '3', b: '4', selection: ['lengths'] }, ] }, 
],
}),
})
/**
 * Back to the theorem, in `Pythagoras`'s remediation: the student writes it (`PythagorasEquation`),
 * or chooses it when the vertices are named (`PythagorasTheorem`), since `AB` can't be typed as one symbol,
 * then the square of the side (`PythagorasSquare`).
 */
export const backToTheorem: $Fragment<v.InferOutput<typeof PythagorasData>> = (g) => g.choose([{ name: 'write', when: (scope) => (scope.vertices === undefined), steps: (b) => b.on('names').ask(PythagorasEquation, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })).say((scope) => <>C'est bien ça{'\u00a0'}: remplace les côtés connus par leurs longueurs.</>).ask(PythagorasSquare, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })) }, { name: 'choose', steps: (b) => b.ask(PythagorasTheorem, (scope) => (sameTriangle(scope))).say((scope) => <>Remplace les côtés connus par leurs longueurs.</>).ask(PythagorasSquare, (scope) => (sameTriangle(scope))) }, ])
$checkAlias<v.InferOutput<typeof PythagorasData>>()('triangle')
$checkModuleName<v.InferOutput<typeof PythagorasData>>()('sameTriangle')
/**
 * Asks for the exact length of the missing side of a right triangle, given the other two:
 * `a` and `b`, the sides of the right angle, and `c`, the hypotenuse.
 * The sides are named `a`, `b` and `c`, or by the letters of `names` in this order, the hypotenuse third,
 * or, with `vertices` instead, by the vertices they join, the right angle at the third: `BC`, `AC` and `AB` for `ABC`.
 * The figure is to scale, and `rotation` turns it, so that the hypotenuse is found wherever it lies.
 * The lengths may be numbers or expressions; a decimal answer is refused, as an exact value is asked.
 * After a near miss, the square root forgotten or negative, a hint, and the question again;
 * a second near miss goes to the theorem.
 * After any other answer, back to the theorem: the student writes it (`PythagorasEquation`),
 * or chooses it when the vertices are named, then the square of the side (`PythagorasSquare`),
 * then the question again.
 * Once right, the student says which mistake the first answer came from, when one gives it,
 * then reads a tip that has them see the triangle rather than the formula.
 *
 * @example
 * <Pythagoras id="hypotenuse" a="3" b="4" />
 * <Pythagoras id="cathete" a="5" c="13" names="xyz" />
 * <Pythagoras id="tourne" a="8" c="17" vertices="PQR" rotation={135} />
 */
export const Pythagoras = $createStep({
schema: { data: PythagorasData, inputs: { attempt: 'exact' } },
name: "math/geometry/Pythagoras",
skill: "geometry/pythagoras",
compute: (v) => v.asked('missingSide', (scope) => {
const missingSide = scope.sides[scope.missing]
return missingSide
}).asked('expected', (scope) => {
const expected = computeLength(scope)
return expected
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
{(scope.vertices) ? <><p>Le triangle {$tex`${scope.vertices}`} est rectangle en {$tex`${scope.vertices[2]}`}. Calcule la valeur exacte de {$tex`${scope.missingSide}`}.</p>
</> : <><p>Le triangle est rectangle. Calcule la valeur exacte de {$tex`${scope.missingSide}`}.</p>
</>}
<TriangleOf triangle={scope} />
<$Attempt>{$tex`${scope.missingSide} =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attempt: scope.expected }),
correctExamples: [{ a: '3', b: '4', attempt: '\\sqrt{25}', }, { a: '1', b: '1', attempt: '\\sqrt{2}' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.missingSide} = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'lengths', when: (scope) => (scope.attempt.isEqual(withoutSquares(scope))), choice: (scope) => <>{(scope.missing === 'c') ? <>J'ai additionné les longueurs au lieu de leurs carrés</> : <>J'ai soustrait les longueurs au lieu de leurs carrés</>}</>, tip: (scope) => <>Écris d'abord le théorème avec les lettres, puis remplace-les par les longueurs.</>, examples: [{ a: '3', b: '4', attempt: '7', }, ] }, 
{ name: 'other-operation', when: (scope) => (scope.attempt.isEqual(withOtherOperation(scope))), choice: (scope) => <>{(scope.missing === 'c') ? <>J'ai soustrait les carrés au lieu de les additionner</> : <>J'ai additionné les carrés au lieu de les soustraire</>}</>, tip: (scope) => <>{markHypotenuse}</>, examples: [{ a: '3', b: '4', attempt: '\\sqrt{7}', }, ] }, 
{ name: 'square', when: (scope) => (scope.attempt.isEqual(computeSquare(scope))), hint: (scope) => <><SquareHint name={scope.missingSide} /></>, choice: (scope) => <>J'ai oublié la racine carrée</>, tip: (scope) => <>{sizeCheck}</>, examples: [{ a: '3', b: '4', attempt: '25', }, ] }, 
{ name: 'negative', when: (scope) => (scope.attempt.isEqual(scope.expected.negate())), hint: (scope) => <><NegativeHint /></>, choice: (scope) => <>J'ai gardé la racine carrée négative</>, tip: (scope) => <>{sizeCheck}</>, examples: [{ a: '3', b: '4', attempt: '-5', }, ] }, 
],
guides: [
{ name: 'back-to-theorem', steps: (g) => g.say((scope) => <>Repartons du théorème de Pythagore.</>).use(backToTheorem).say((scope) => <>Il ne reste plus qu'à trouver {$tex`${scope.missingSide}`}.</>), examples: [{ a: '3', b: '4', attempt: '6', }, ] }, 
],
}),
migrations: [({ data, state: { length, ...state } }) => ({ data, state: { ...state, attempt: length } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkAlias<typeof scope>()('triangle')
$checkModuleName<typeof scope>()('computeLength')
$checkModuleName<typeof scope>()('withoutSquares')
$checkModuleName<typeof scope>()('withOtherOperation')
$checkModuleName<typeof scope>()('markHypotenuse')
$checkModuleName<typeof scope>()('computeSquare')
$checkModuleName<typeof scope>()('sizeCheck')
return (scope.attempt.isEqual(scope.expected)
)
},
})
