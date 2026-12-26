// Generated from CoordinatePythagoras.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: two points, `<CoordinatePythagoras A={['-1', '2']} B={['2', '6']} />`, which asks for `AB = 5`,
 * and how much of the figure is shown: `figure` (the points in a coordinate system, by default when their coordinates are numbers),
 * `triangle` (the right triangle whose hypotenuse is `AB`) and `legs` (the lengths of its other sides).
 * Two points on a parallel to an axis are refused, with a message for the teacher.
 */
export const CoordinatePythagorasData = v.pipe(
  v.object({
    /** The coordinates of `A`, such as `['1', '-2']`. */
    A: schemas.point,
    /** The coordinates of `B`. */
    B: schemas.point,
    ...scaffoldingEntries,
  }),
  v.transform((data) => withFigure(data, [data.A, data.B])),
  v.rawCheck(({ dataset, addIssue }) => {
    const message =
      dataset.typed && scaffoldingIssue(dataset.value, [dataset.value.A, dataset.value.B])
    if (message) addIssue({ message })
  }),
  v.check(
    ({ A, B }) => A.N().every((a, i) => a !== B.N()[i]),
    'A and B on a parallel to an axis make no triangle: change a coordinate',
  ),
)

/**
 * The frequent mistakes in a distance between two points, each with what the coach says, written once for several exercises:
 * `lengthsAdded`, the two sides added rather than their squares;
 * `negativeSquare`, a negative difference squared as negative, `(-3)^2 = -9`;
 * `coordinatesAdded`, the coordinates added rather than subtracted;
 * `rootForgotten`, the square root forgotten;
 * `originToA` and `originToB`, the distance from the origin to one point;
 * `negativeRoot`, a negative distance.
 * A `mistake from distanceMistakes.rootForgotten` takes one, its choice and its tip, and adds its own `test` lines.
 */
export const distanceMistakes = makeDistanceMistakes(
  ({ A, B }: { A: Vector; B: Vector }) => [A, B] as const,
  ({ attempt }: { attempt: Expression<'output'> }) => attempt,
)
// end of helpers
import * as v from 'valibot'
import { AxesFigure, buildRightTriangle, makeDistanceMistakes, scaffoldingEntries, scaffoldingIssue, withFigure } from './distance'
import { schemas, type Expression, type Vector } from '@learning/core'
/**
 * Asks for the exact length `AB` of the segment between two points given by their coordinates, `A` and `B`,
 * in Pythagoras's words: the hypotenuse of the right triangle `ABC` whose sides are parallel to the axes,
 * right-angled at `C`, which has the abscissa of `B` and the ordinate of `A`.
 * Its scaffolding is part of its data: the points drawn in a coordinate system (by default when their coordinates are numbers, or `figure={false}`),
 * `triangle` the right triangle, `legs` the lengths of its sides.
 * After a near miss, the square root forgotten or negative, a hint, and the question again;
 * a second near miss goes to the scaffold.
 * After any other answer, the student builds what the scaffolding doesn't show yet (`RightTriangleScaffold`):
 * places the vertex of the right angle (`RightAngleVertex`), unless the triangle is drawn,
 * then finds the length of each side of the right angle with that vertex (`AxisLength`), unless labelled,
 * then `AB` by `Pythagoras`, then the question again.
 * Once right, the student says which mistake the first answer came from, when one gives it,
 * named as they computed it (« J'ai calculé (−3)² = −9 »), then reads a tip to see the triangle instead.
 *
 * @example
 * <CoordinatePythagoras id="distance" A={['1', '-2']} B={['4', '2']} triangle />
 * <CoordinatePythagoras id="distance-coordonnees" A={['-3', '1']} B={['2', '-1']} figure={false} />
 * With letters as coordinates, nothing is drawn, and the remediation goes straight to `Pythagoras`.
 */
export const CoordinatePythagoras = $createStep({
schema: { data: CoordinatePythagorasData, inputs: { attempt: 'exact' } },
name: "math/geometry/CoordinatePythagoras",
skill: "geometry/distance",
compute: (v) => v.asked('AB', (scope) => {
const AB = scope.B.subtract(scope.A).norm()
return AB
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Dans un repère orthonormé, on donne les points {$tex`A${scope.A.coordinates()}`} et {$tex`B${scope.B.coordinates()}`}. Calcule la valeur exacte de la longueur {$tex`AB`}.</p>
{(scope.figure) ? <><AxesFigure from={scope.A.N()} to={scope.B.N()} names="ABC" triangle={scope.triangle} legs={scope.legs} />
</> : null}
<$Attempt>{$tex`AB =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('start', (scope) => {
const start = scope.A
return start
}).answered('end', (scope) => {
const end = scope.B
return end
}),
answer: (scope) => ({ attempt: scope.AB }),
correctExamples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '\\sqrt{25}', }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$tex`AB = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ ...distanceMistakes.lengthsAdded, examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '7', }, ] }, 
{ ...distanceMistakes.negativeSquare, examples: [{ A: ['1', '1'], B: ['-2', '5'], attempt: '\\sqrt{7}' }, ] }, 
{ ...distanceMistakes.coordinatesAdded, examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '\\sqrt{41}', }, ] }, 
{ ...distanceMistakes.rootForgotten, examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '25', }, ] }, 
{ ...distanceMistakes.originToB, examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '\\sqrt{20}', }, ] }, 
{ ...distanceMistakes.originToA, examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '\\sqrt{5}', }, ] }, 
{ ...distanceMistakes.negativeRoot, examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '-5', }, ] }, 
],
guides: [
{ name: 'right-triangle', steps: (g) => g.use(buildRightTriangle).say((scope) => <>C'est la longueur {$tex`AB`} demandée.</>), examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '6', }, ] }, 
],
}),
migrations: [({ data, state: { length, ...state } }) => ({ data, state: { ...state, attempt: length } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
return (scope.attempt.isEqual(scope.AB)
)
},
})
void (() => {
const read = $checkRead([distanceMistakes.lengthsAdded, distanceMistakes.negativeSquare, distanceMistakes.coordinatesAdded, distanceMistakes.rootForgotten, distanceMistakes.originToB, distanceMistakes.originToA, distanceMistakes.negativeRoot, buildRightTriangle, ])
read('start')
read('end')
})
