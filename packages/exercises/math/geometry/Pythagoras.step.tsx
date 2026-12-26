// Generated from Pythagoras.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/** The square of each side from the other two, the legs `a` and `b` and the hypotenuse `c`: `c^2 = a^2 + b^2`, `a^2 = c^2 - b^2`… */
export const squareFormulas = { a: 'c^2 - b^2', b: 'c^2 - a^2', c: 'a^2 + b^2' } as const

/**
 * The theorem (`right`, `c^2 = a^2 + b^2`), and what students write instead, `c` being the hypotenuse:
 * `hypotenuseA` and `hypotenuseB`, another side taken for the hypotenuse, `a^2 = b^2 + c^2`;
 * `lengths`, the sides added rather than their squares, `c = a + b`.
 */
export const relations = {
  right: 'c^2 = a^2 + b^2',
  hypotenuseA: 'a^2 = b^2 + c^2',
  hypotenuseB: 'b^2 = a^2 + c^2',
  lengths: 'c = a + b',
} as const

export type Triangle = Sides & { missing: Side; sides: SideNames }

/** The lengths of the known sides by their names, such as `p = 3` and `q = 4`, to put in what the student writes. */
export const byName = (data: Triangle) => {
  const values: Record<string, Expression<'output'>> = {}
  for (const [side, value] of Object.entries(known(data))) values[data.sides[side as Side]] = value
  return values
}

/**
 * One of `relations`, written with the triangle's names and the known lengths:
 * `c^2 = a^2 + b^2` becomes `r^2 = 3^2 + 4^2` for the legs `p = 3`, `q = 4` and the hypotenuse `r`.
 */
export const relation = (data: Triangle, latex: string) =>
  expr(withNames(latex, data.sides)).subs(byName(data))

/** The square of the missing side: `25` for the legs 3 and 4, `16` for the leg 3 and the hypotenuse 5. */
export const computeSquare = (data: Triangle) =>
  expr(squareFormulas[data.missing]).subs(known(data))

/** The exact length of the missing side: `5` for the legs 3 and 4, `\sqrt{13}` for the legs 2 and 3. */
export const computeLength = (data: Triangle) => computeSquare(data).sqrt()

/** Whether the student's equation is one of `relations`, such as the theorem, however it is written: `3^2 + 4^2 = r^2` for the theorem. */
export const wroteRelation = (data: Triangle & { attempt: Expression<'output'> }, latex: string) =>
  data.attempt.subs(byName(data)).isEquivalent(relation(data, latex))

/** The wrong length of a student who adds the squares for a leg, or subtracts them for the hypotenuse: `\sqrt{34}` for the leg of 3 and 5. */
export const withOtherOperation = (data: Triangle) =>
  expr(otherOperation[data.missing]).subs(known(data)).sqrt()

/** The wrong length of a student who adds or subtracts the lengths rather than their squares: `7` for the legs 3 and 4. */
export const withoutSquares = (data: Triangle) =>
  expr(lengthFormulas[data.missing]).subs(known(data))

/** The square of each side with the other operation: the squares added for a leg, subtracted for the hypotenuse. */
const otherOperation = {
  a: 'c^2 + b^2',
  b: 'c^2 + a^2',
  c: '\\left|a^2 - b^2\\right|',
} as const

/** Each side from the lengths themselves, rather than their squares. */
const lengthFormulas = { a: 'c - b', b: 'c - a', c: 'a + b' } as const

/** What the coach advises after a square or a negative length given for a length: compare it with the sides of the figure. */
export const sizeCheck =
  "Compare ta réponse aux côtés de la figure\u00a0: l'hypoténuse est le plus long, mais elle est plus courte que les deux autres mis bout à bout."

/** What the coach advises after another side taken for the hypotenuse: mark it on the figure first. */
export const markHypotenuse = "Marque l'hypoténuse sur la figure avant d'écrire le théorème."

/** What the coach asks after a square given for a length: « Ta réponse est-elle r, ou r² ? ». */
export function SquareHint(props: { name: string }) {
  return (
    <>
      Ta réponse est-elle {tex`${props.name}`}, ou {tex`${props.name}^2`}
      {'\u202f'}?
    </>
  )
}

/** What the coach says after a negative length: a length is never negative; `quantity` names it otherwise, as « Une norme ». */
export function NegativeHint(props: { quantity?: string }) {
  return (
    <>
      {props.quantity ?? 'Une longueur'} peut-elle être négative{'\u202f'}?
    </>
  )
}

/**
 * Draws the triangle of the question, the side to find marked:
 * each exercise of the guide shows it, so that a student who has scrolled past the question still sees the triangle.
 */
export function TriangleOf(props: {
  triangle: Triangle & { vertices?: string; rotation: number }
}) {
  return (
    <RightTriangleFigure
      a={props.triangle.a}
      b={props.triangle.b}
      c={props.triangle.c}
      ask={props.triangle.missing}
      sides={props.triangle.sides}
      vertices={props.triangle.vertices}
      rotation={props.triangle.rotation}
    />
  )
}

/**
 * What a page gives this exercise: two of the three sides, the legs `a` and `b` and the hypotenuse `c`,
 * the names of the vertices or of the sides, and how far the figure is turned,
 * `<Pythagoras a="3" b="4" vertices="ABC" rotation={30} />`, which asks for the missing side, here the hypotenuse, 5.
 * Not exactly two sides are refused, with a message for the teacher.
 */
export const PythagorasData = v.pipe(
  triangleSchema,
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeTriangle(value)
    if (triangle === undefined) {
      addIssue({ message: 'Give exactly two of the sides a, b and c of Pythagoras' })
      return NEVER
    }
    return triangle
  }),
)

/**
 * What a page gives this exercise: a right triangle whose sides are named by letters, `<PythagorasEquation a="3" b="4" names="pqr" />`,
 * which asks for the theorem's equation, `p^2 + q^2 = r^2` with the known lengths;
 * not by vertices, since a student can't type a side `AB` as one letter.
 */
export const PythagorasEquationData = v.pipe(
  v.object(namedTriangleEntries),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeTriangle(value)
    if (triangle === undefined) {
      addIssue({ message: 'Give exactly two of the sides a, b and c of PythagorasEquation' })
      return NEVER
    }
    return triangle
  }),
)

/** The student's equation, such as `3^2 + 4^2 = r^2`: an answer without `=` is refused before it is graded, and doesn't count as a mistake. */
export const equationInput = v.pipe(
  schemas.expr,
  v.check((equation) => equation.isEquation(), 'Écris une égalité, avec le signe =.'),
)
// end of helpers
import * as v from 'valibot'
import { MultipleChoice, tex, expr, schemas, type Expression } from '@learning/core'
import { PythagorasWater } from './PythagorasWater'
import { sameTriangle, withNames, completeTriangle, known, namedTriangleEntries, RightTriangleFigure, triangleSchema, type Side, type SideNames, type Sides } from './RightTriangle'
import { OppositeSide } from './TrigonometricRatios.step.tsx'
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
        (await Promise.resolve(wroteRelation(scope, relations.hypotenuseA))) || (await Promise.resolve(wroteRelation(scope, relations.hypotenuseB)))), description: (scope) => <>J'ai pris un côté de l'angle droit pour l'hypoténuse</>, hint: (scope) => <>Regarde bien la figure{'\u00a0'}: quel côté est opposé à l'angle droit{'\u202f'}?</>, tip: (scope) => <>{markHypotenuse}</>, steps: (g) => g.ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })).say((scope) => <>{$tex`${scope.sides.c}`} est l'hypoténuse{'\u00a0'}: écris à nouveau le théorème.</>), examples: [{ a: '3', b: '4', names: 'pqr', attempt: 'p^2 = q^2 + r^2', }, ] }, 
],
guides: [
{ name: 'water', steps: (g) => g.say((scope) => <>Clique sur «{'\u00a0'}Verser{'\u00a0'}» et regarde où va l'eau.</>).show((scope) => <><PythagorasWater a={scope.a} b={scope.b} c={scope.c} sides={scope.sides} /></>).say((scope) => <>Écris maintenant le théorème à nouveau.</>), examples: [{ a: '3', b: '4', names: 'pqr', attempt: 'r = p + q', }, ] }, 
],
}),
migrations: [({ data, state: { equation, ...state } }) => ({ data, state: { ...state, attempt: equation } }), ],
grade: async (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkAlias<typeof scope>()('triangle')
$checkModuleName<typeof scope>()('relation')
$checkModuleName<typeof scope>()('relations')
$checkModuleName<typeof scope>()('wroteRelation')
$checkModuleName<typeof scope>()('markHypotenuse')
return ((await Promise.resolve(scope.attempt.unknowns().includes(scope.sides[scope.missing]))) && (await Promise.resolve(wroteRelation(scope, relations.right)))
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
export const backToTheorem: $Fragment<v.InferOutput<typeof PythagorasData>> = (g) => g.choose([{ when: (scope) => (scope.vertices === undefined), steps: (b) => b.on('names').ask(PythagorasEquation, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })).say((scope) => <>C'est bien ça{'\u00a0'}: remplace les côtés connus par leurs longueurs.</>).ask(PythagorasSquare, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })) }, { steps: (b) => b.ask(PythagorasTheorem, (scope) => (sameTriangle(scope))).say((scope) => <>Remplace les côtés connus par leurs longueurs.</>).ask(PythagorasSquare, (scope) => (sameTriangle(scope))) }, ])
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
{ name: 'lengths', when: (scope) => (scope.attempt.isEqual(withoutSquares(scope))), description: (scope) => <>{(scope.missing === 'c') ? <>J'ai additionné les longueurs au lieu de leurs carrés</> : <>J'ai soustrait les longueurs au lieu de leurs carrés</>}</>, tip: (scope) => <>Écris d'abord le théorème avec les lettres, puis remplace-les par les longueurs.</>, examples: [{ a: '3', b: '4', attempt: '7', }, ] }, 
{ name: 'other-operation', when: (scope) => (scope.attempt.isEqual(withOtherOperation(scope))), description: (scope) => <>{(scope.missing === 'c') ? <>J'ai soustrait les carrés au lieu de les additionner</> : <>J'ai additionné les carrés au lieu de les soustraire</>}</>, tip: (scope) => <>{markHypotenuse}</>, examples: [{ a: '3', b: '4', attempt: '\\sqrt{7}', }, ] }, 
{ name: 'square', when: (scope) => (scope.attempt.isEqual(computeSquare(scope))), description: (scope) => <>J'ai oublié la racine carrée</>, hint: (scope) => <><SquareHint name={scope.missingSide} /></>, tip: (scope) => <>{sizeCheck}</>, examples: [{ a: '3', b: '4', attempt: '25', }, ] }, 
{ name: 'negative', when: (scope) => (scope.attempt.isEqual(scope.expected.negate())), description: (scope) => <>J'ai gardé la racine carrée négative</>, hint: (scope) => <><NegativeHint /></>, tip: (scope) => <>{sizeCheck}</>, examples: [{ a: '3', b: '4', attempt: '-5', }, ] }, 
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
