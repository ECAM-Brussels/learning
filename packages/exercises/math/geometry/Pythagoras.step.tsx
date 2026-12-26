// Generated from Pythagoras.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import {
  createDerivedStep,
  expr,
  feedback,
  MultipleChoice,
  schemas,
  tex,
  type Expression,
} from '@learning/core'
import * as v from 'valibot'
import { PythagorasWater } from './PythagorasWater'
import {
  completeTriangle,
  known,
  namedTriangleEntries,
  RightTriangleFigure,
  sameTriangle,
  triangleSchema,
  withNames,
  type Side,
  type SideNames,
  type Sides,
} from './RightTriangle'
import { OppositeSide } from './TrigonometricRatios'
/** The square of each side, from the other two. */
const squareFormulas = { a: 'c^2 - b^2', b: 'c^2 - a^2', c: 'a^2 + b^2' } as const
/** The theorem, and the relations that frequent mistakes write instead, in `a`, `b` and `c`. */
const relations = {
  right: 'c^2 = a^2 + b^2',
  hypotenuseA: 'a^2 = b^2 + c^2',
  hypotenuseB: 'b^2 = a^2 + c^2',
  lengths: 'c = a + b',
} as const
type Triangle = Sides & { missing: Side; sides: SideNames }
/** The known sides by their names, such as `{ p: 3, q: 4 }`, to substitute in what the student writes. */
const byName = (data: Triangle) => {
  const values: Record<string, Expression<'output'>> = {}
  for (const [side, value] of Object.entries(known(data))) values[data.sides[side as Side]] = value
  return values
}
/** A relation in `a`, `b` and `c`, written with the names of the sides, the known ones replaced by their lengths. */
const relation = (data: Triangle, latex: string) =>
  expr(withNames(latex, data.sides)).subs(byName(data))
/** The square of the missing side. */
const squareValue = (data: Triangle) => expr(squareFormulas[data.missing]).subs(known(data))
/** The length of the missing side, exact. */
const computeLength = (data: Triangle) => squareValue(data).sqrt()
/** The square of each side with the other operation: the squares added for a leg, subtracted for the hypotenuse. */
const otherOperation = { a: 'c^2 + b^2', b: 'c^2 + a^2', c: '\\left|a^2 - b^2\\right|' } as const
/** Each side from the lengths themselves, rather than their squares. */
const lengthFormulas = { a: 'c - b', b: 'c - a', c: 'a + b' } as const
/** The tip after a square or a negative length: a check that would have caught it. */
export const sizeCheck =
  "Compare ta réponse aux côtés de la figure\u00a0: l'hypoténuse est le plus long, mais elle est plus courte que les deux autres mis bout à bout."
/** The tip after the hypotenuse taken for another side. */
const markHypotenuse = "Marque l'hypoténuse sur la figure avant d'écrire le théorème."
/** The frequent mistakes of `Pythagoras`, from the most frequent. */
/** The hint after a square given for a length named `name`, in LaTeX. */
export function SquareHint(props: { name: string }) {
  return (
    <>
      Ta réponse est-elle {tex`${props.name}`}, ou {tex`${props.name}^2`}
      {'\u202f'}?
    </>
  )
}
/** The hint after a negative length, or another `quantity`, such as « Une norme ». */
export function NegativeHint(props: { quantity?: string }) {
  return (
    <>
      {props.quantity ?? 'Une longueur'} peut-elle être négative{'\u202f'}?
    </>
  )
}
/**
 * The figure of a triangle of `Pythagoras`'s steps, the side to find marked:
 * each step of its remediation shows it, so that a student who has scrolled past the question still sees the triangle.
 */
function TriangleOf(props: { triangle: Triangle & { vertices?: string; rotation: number } }) {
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
 * The data of `Pythagoras`: two of the three sides, their names or those of the vertices, and how the figure is turned,
 * then, filled in once, the side left out, to find, and the names of the sides.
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
 * Asks for the square of the missing side of a right triangle, given as for `Pythagoras`,
 * the theorem written in the names of its sides above its figure, to put the lengths in.
 * After a wrong answer, it shows the calculation, then what follows the step:
 * the remediation goes on with the side itself.
 * A step of `Pythagoras`'s remediation.
 *
 * @example
 * <PythagorasSquare a="3" b="4" names="pqr" />
 */
export const PythagorasSquare = $step.createStep({
schema: { data: PythagorasData, inputs: { attempt: 'exact' } },
name: "math/geometry/Pythagoras/PythagorasSquare",
skill: "geometry/pythagoras",
compute: (v) => v.asked('side', (scope) => (scope.sides[scope.missing])),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Dans ce triangle, {$step.tex`${withNames(relations.right, scope.sides)}`}. Que vaut {$step.tex`${scope.side}^2`}{'\u202f'}?</p>
<TriangleOf triangle={scope} />
<$components.Attempt>{$step.tex`${scope.side}^2 =`} {scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
guides: [
{ name: 'calculation', then: (g) => g.say((scope) => <>{(tex.steps([`${scope.side}^2`, withNames(squareFormulas[scope.missing], scope.sides), ...squareValue(scope).steps()]))}</>).moveOn(), examples: [{ a: '3', b: '4', attempt: '49' }, ] }, 
],
}),
migrations: [({ data, state: { square, ...state } }) => ({ data, state: { ...state, attempt: square } }), ],
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('withNames')
$step.checkModuleName<typeof scope>()('relations')
$step.checkModuleName<typeof scope>()('tex')
$step.checkModuleName<typeof scope>()('squareFormulas')
$step.checkModuleName<typeof scope>()('squareValue')
return (scope.attempt.isEqual(squareValue(scope))
)
},
})
/**
 * The data of `PythagorasEquation`: a right triangle whose sides are named by letters,
 * since a student can't type a side named by two vertices, `AB`, as one symbol.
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
/** An equation, such as `3^2 + 4^2 = r^2`: an answer without `=` is refused before it is graded. */
const equationInput = v.pipe(
  schemas.expr,
  v.check((equation) => equation.isEquation(), 'Écris une égalité, avec le signe =.'),
)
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
export const PythagorasEquation = $step.createStep({
schema: { data: PythagorasEquationData, inputs: { attempt: equationInput } },
name: "math/geometry/Pythagoras/PythagorasEquation",
skill: "geometry/pythagoras",
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Écris le théorème de Pythagore dans ce triangle.</p>
<TriangleOf triangle={scope} />
<$components.Attempt>{scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
answer: (scope) => ({ attempt: relation(scope, relations.right) }),
correctExamples: [{ a: '3', b: '4', names: 'pqr', attempt: '3^2 + 4^2 = r^2' }, ],
ask: (scope) => <>Tu avais d'abord écrit {$step.tex`${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'hypotenuse', when: async (scope) => (
        (await scope.attempt.subs(byName(scope)).isEquivalent(relation(scope, relations.hypotenuseA))) ||
        (await scope.attempt.subs(byName(scope)).isEquivalent(relation(scope, relations.hypotenuseB)))), hint: (scope) => <>Regarde bien la figure{'\u00a0'}: quel côté est opposé à l'angle droit{'\u202f'}?</>, choice: (scope) => <>J'ai pris un côté de l'angle droit pour l'hypoténuse</>, tip: (scope) => <>{markHypotenuse}</>, then: (g) => g.ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })).say((scope) => <>{$step.tex`${scope.sides.c}`} est l'hypoténuse{'\u00a0'}: écris à nouveau le théorème.</>), examples: [{ a: '3', b: '4', names: 'pqr', attempt: 'p^2 = q^2 + r^2' }, ] }, 
],
guides: [
{ name: 'water', then: (g) => g.say((scope) => <>Clique sur «{'\u00a0'}Verser{'\u00a0'}» et regarde où va l'eau.</>).show((scope) => <><PythagorasWater a={scope.a} b={scope.b} c={scope.c} sides={scope.sides} /></>).say((scope) => <>Écris maintenant le théorème à nouveau.</>), examples: [{ a: '3', b: '4', names: 'pqr', attempt: 'r = p + q' }, ] }, 
],
}),
migrations: [({ data, state: { equation, ...state } }) => ({ data, state: { ...state, attempt: equation } }), ],
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('relation')
$step.checkModuleName<typeof scope>()('relations')
$step.checkModuleName<typeof scope>()('byName')
$step.checkModuleName<typeof scope>()('markHypotenuse')
return (
    [
      scope.attempt.unknowns().includes(scope.sides[scope.missing]),
      scope.attempt.subs(byName(scope)).isEquivalent(relation(scope, relations.right)),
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
export const PythagorasTheorem = createDerivedStep(MultipleChoice, {
  schema: PythagorasData,
  data: (triangle) => {
    const relation = (latex: string) => tex`${withNames(latex, triangle.sides)}`
    return {
      prompt: (
        <>
          <p>Quelle égalité le théorème de Pythagore donne-t-il dans ce triangle{'\u202f'}?</p>
          <TriangleOf triangle={triangle} />
        </>
      ),
      choices: {
        right: relation(relations.right),
        hypotenuseA: relation(relations.hypotenuseA),
        hypotenuseB: relation(relations.hypotenuseB),
        lengths: relation(relations.lengths),
      },
      answer: 'right',
      shuffle: true,
    }
  },
  feedback: feedback({
    guides: [
      {
        name: 'theorem',
        then: (g) =>
          g
            .say(({ sides }) => (
              <>
                C'est {tex`${withNames(relations.right, sides)}`}
                {'\u00a0'}: le carré de l'hypoténuse {tex`${sides.c}`}, opposée à l'angle droit, est
                la somme des carrés des deux autres côtés.
              </>
            ))
            .moveOn(),
        examples: [{ a: '3', b: '4', selection: ['lengths'] }],
      },
    ],
  }),
  name: 'math/geometry/Pythagoras/PythagorasTheorem',
})
/**
 * Back to the theorem, in `Pythagoras`'s remediation: the student writes it (`PythagorasEquation`),
 * or chooses it when the vertices are named (`PythagorasTheorem`), since `AB` can't be typed as one symbol,
 * then the square of the side (`PythagorasSquare`).
 */
export const backToTheorem: $step.Fragment<v.InferOutput<typeof PythagorasData>> = (g) => g.choose([{ name: 'write', when: (scope) => (scope.vertices === undefined), then: (b) => b.on('names').ask(PythagorasEquation, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })).say((scope) => <>C'est bien ça{'\u00a0'}: remplace les côtés connus par leurs longueurs.</>).ask(PythagorasSquare, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, names: scope.names, rotation: scope.rotation })) }, { name: 'choose', then: (b) => b.ask(PythagorasTheorem, (scope) => (sameTriangle(scope))).say((scope) => <>Remplace les côtés connus par leurs longueurs.</>).ask(PythagorasSquare, (scope) => (sameTriangle(scope))) }, ])
$step.checkModuleName<v.InferOutput<typeof PythagorasData>>()('sameTriangle')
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
export const Pythagoras = $step.createStep({
schema: { data: PythagorasData, inputs: { attempt: 'exact' } },
name: "math/geometry/Pythagoras",
skill: "geometry/pythagoras",
compute: (v) => v.asked('side', (scope) => (scope.sides[scope.missing])).asked('expected', (scope) => (computeLength(scope))),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
{(scope.vertices) ? <><p>Le triangle {$step.tex`${scope.vertices}`} est rectangle en {$step.tex`${scope.vertices[2]}`}. Calcule la valeur exacte de {$step.tex`${scope.side}`}.</p>
</> : <><p>Le triangle est rectangle. Calcule la valeur exacte de {$step.tex`${scope.side}`}.</p>
</>}
<TriangleOf triangle={scope} />
<$components.Attempt>{$step.tex`${scope.side} =`} {scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
answer: (scope) => ({ attempt: scope.expected }),
correctExamples: [{ a: '3', b: '4', attempt: '\\sqrt{25}' }, { a: '1', b: '1', attempt: '\\sqrt{2}' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`${scope.side} = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'lengths', when: (scope) => (scope.attempt.isEqual(expr(lengthFormulas[scope.missing]).subs(known(scope)))), choice: (scope) => <>{(scope.missing === 'c') ? <>J'ai additionné les longueurs au lieu de leurs carrés</> : <>J'ai soustrait les longueurs au lieu de leurs carrés</>}</>, tip: (scope) => <>Écris d'abord le théorème avec les lettres, puis remplace-les par les longueurs.</>, examples: [{ a: '3', b: '4', attempt: '7' }, ] }, 
{ name: 'other-operation', when: (scope) => (scope.attempt.isEqual(expr(otherOperation[scope.missing]).subs(known(scope)).sqrt())), choice: (scope) => <>{(scope.missing === 'c') ? <>J'ai soustrait les carrés au lieu de les additionner</> : <>J'ai additionné les carrés au lieu de les soustraire</>}</>, tip: (scope) => <>{markHypotenuse}</>, examples: [{ a: '3', b: '4', attempt: '\\sqrt{7}' }, ] }, 
{ name: 'square', when: (scope) => (scope.attempt.isEqual(squareValue(scope))), hint: (scope) => <><SquareHint name={scope.side} /></>, choice: (scope) => <>J'ai oublié la racine carrée</>, tip: (scope) => <>{sizeCheck}</>, examples: [{ a: '3', b: '4', attempt: '25' }, ] }, 
{ name: 'negative', when: (scope) => (scope.attempt.isEqual(scope.expected.negate())), hint: (scope) => <><NegativeHint /></>, choice: (scope) => <>J'ai gardé la racine carrée négative</>, tip: (scope) => <>{sizeCheck}</>, examples: [{ a: '3', b: '4', attempt: '-5' }, ] }, 
],
guides: [
{ name: 'back-to-theorem', then: (g) => g.say((scope) => <>Repartons du théorème de Pythagore.</>).use(backToTheorem).say((scope) => <>Il ne reste plus qu'à trouver {$step.tex`${scope.side}`}.</>), examples: [{ a: '3', b: '4', attempt: '6' }, ] }, 
],
}),
migrations: [({ data, state: { length, ...state } }) => ({ data, state: { ...state, attempt: length } }), ],
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('computeLength')
$step.checkModuleName<typeof scope>()('expr')
$step.checkModuleName<typeof scope>()('lengthFormulas')
$step.checkModuleName<typeof scope>()('known')
$step.checkModuleName<typeof scope>()('otherOperation')
$step.checkModuleName<typeof scope>()('markHypotenuse')
$step.checkModuleName<typeof scope>()('squareValue')
$step.checkModuleName<typeof scope>()('sizeCheck')
return (scope.attempt.isEqual(scope.expected)
)
},
})
