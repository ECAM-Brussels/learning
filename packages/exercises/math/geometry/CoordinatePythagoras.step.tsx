// Generated from CoordinatePythagoras.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import { schemas, vector, type Expression, type Vector } from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'
import {
  AxesFigure,
  distanceMistakes,
  rightTriangleScaffold,
  scaffoldingEntries,
  scaffoldingIssue,
  withFigure,
  xy,
} from './distance'
/**
 * The data of `CoordinatePythagoras`: two points and the scaffolding,
 * then, filled in once, the vertex `C` of the right angle and the lengths of the triangle.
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
  v.transform((data) => {
    const [, yA] = xy(data.A)
    const [xB] = xy(data.B)
    // Only squared, by Pythagoras: c - a rather than |c - a| when the coordinates are letters.
    const [AC, BC] = xy(data.B.subtract(data.A).absWhereKnown())
    return { ...data, C: vector([xB, yA]), AC, BC, AB: data.B.subtract(data.A).norm() }
  }),
)
const distance = distanceMistakes(
  ({ A, B }: { A: Vector; B: Vector }) => [A, B] as const,
  ({ length }: { length: Expression<'output'> }) => length,
)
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
export const CoordinatePythagoras = $step.createStep({
schema: { data: CoordinatePythagorasData, inputs: { length: 'exact' } },
name: "math/geometry/CoordinatePythagoras",
skill: "geometry/distance",
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Dans un repère orthonormé, on donne les points {$step.tex`A${scope.A.coordinates()}`} et {$step.tex`B${scope.B.coordinates()}`}.
    Calcule la valeur exacte de la longueur {$step.tex`AB`}.</p>
<Show when={scope.figure}>
      <AxesFigure from={scope.A.N()} to={scope.B.N()} names="ABC" triangle={scope.triangle} legs={scope.legs} />
    </Show>
<$components.Attempt>{$step.tex`AB =`} {scope.fields.length}</$components.Attempt>
</>)
},
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
return scope.length.isEqual(scope.AB)
},
feedback: $step.feedback({
compute: (v) => v.answered('from', (scope) => (scope.A)).answered('to', (scope) => (scope.B)),
answer: (scope) => ({ length: scope.AB }),
correctExamples: [{ A: ['1', '-2'], B: ['4', '2'], length: '\\sqrt{25}' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`AB = ${scope.length}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ ...distance.lengths, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '7' }, ] }, 
{ ...distance.square, examples: [{ A: ['1', '1'], B: ['-2', '5'], length: '\\sqrt{7}' }, ] }, 
{ ...distance.sum, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '\\sqrt{41}' }, ] }, 
{ ...distance.root, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '25' }, ] }, 
{ ...distance.originB, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '\\sqrt{20}' }, ] }, 
{ ...distance.originA, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '\\sqrt{5}' }, ] }, 
{ ...distance.negative, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '-5' }, ] }, 
],
guides: [
{ name: 'right-triangle', then: (g) => g.use(rightTriangleScaffold).say((scope) => <>C'est la longueur {$step.tex`AB`} demandée.</>), examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '6' }, ] }, 
],
}),
})
