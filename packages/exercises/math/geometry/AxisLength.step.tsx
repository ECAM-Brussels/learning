// Generated from AxisLength.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import { schemas, type Vector } from '@learning/core'
import * as v from 'valibot'
import { NegativeHint } from './Pythagoras'
/** The names of the coordinate that changes along a segment parallel to an axis. */
const axes = [
  { coordinate: 'abscisses', axis: "l'axe des abscisses", letter: 'x' },
  { coordinate: 'ordonnées', axis: "l'axe des ordonnées", letter: 'y' },
] as const
/** The indices of the coordinates in which two points differ. */
const findDiffering = (P: Vector, Q: Vector) => {
  const [p, q] = [P.N(), Q.N()]
  return [0, 1].filter((i) => p[i] !== q[i])
}
/** The data of `AxisLength`: the names of two points, such as `AC`, and their coordinates, on a parallel to an axis. */
const AxisLengthData = v.pipe(
  v.object({
    /** The names of the two points, `AC`. */
    names: v.pipe(v.string(), v.regex(/^[A-Z]{2}$/, 'Name the two points, such as AC')),
    /** The coordinates of the first point. */
    P: schemas.point,
    /** The coordinates of the second. */
    Q: schemas.point,
  }),
  v.check(
    ({ P, Q }) => findDiffering(P, Q).length === 1,
    'The two points of AxisLength are on a parallel to an axis',
  ),
)
/**
 * Asks for the length of a segment parallel to an axis, given the coordinates of its ends:
 * the difference of the coordinate that changes, the larger minus the smaller.
 * After the coordinates subtracted the wrong way, a hint, and the question again;
 * after any other answer, or a second near miss, the coach says where both points are on the axis,
 * then the question again, and, once right, which mistake the first answer came from, with a tip.
 * A step of `CoordinatePythagoras`'s remediation.
 *
 * @example
 * <AxisLength id="ac" names="AC" P={['1', '-2']} Q={['4', '-2']} />
 */
export const AxisLength = $step.createStep({
schema: { data: AxisLengthData, inputs: { attempt: 'exact' } },
name: "math/geometry/CoordinatePythagoras/AxisLength",
skill: "geometry/distance",
compute: (v) => v.asked('axis', (scope) => {
const axis = findDiffering(scope.P, scope.Q)[0] as 0 | 1
return axis
}).asked('from', (scope) => {
const from = scope.P.components[scope.axis]!
return from
}).asked('to', (scope) => {
const to = scope.Q.components[scope.axis]!
return to
}).asked('expected', (scope) => {
const expected = scope.Q.subtract(scope.P).abs().components[scope.axis]!
return expected
}),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>On donne {$step.tex`${scope.names[0]} ${scope.P.coordinates()}`} et {$step.tex`${scope.names[1]} ${scope.Q.coordinates()}`}.
    Calcule la longueur {$step.tex`${scope.names}`}.</p>
<$components.Attempt>{$step.tex`${scope.names} =`} {scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
answer: (scope) => ({ attempt: scope.expected }),
ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`${scope.names} = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'added', when: (scope) => (scope.attempt.isEqual(scope.to.add(scope.from).abs())), choice: (scope) => <>J'ai additionné les {axes[scope.axis].coordinate}</>, tip: (scope) => <>Compte les carreaux entre les deux points sur la figure.</>, examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '5', }, ] }, 
{ name: 'reversed', when: (scope) => (scope.attempt.isEqual(scope.expected.negate())), hint: (scope) => <><NegativeHint /></>, choice: (scope) => <>J'ai soustrait dans le mauvais ordre</>, tip: (scope) => <>Soustrais toujours la plus petite coordonnée de la plus grande.</>, examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '-3', }, ] }, 
],
guides: [
{ name: 'on-the-axis', steps: (g) => g.say((scope) => <>Sur {axes[scope.axis].axis}, {$step.tex`${scope.names[0]}`} est en {$step.tex`${scope.from}`} et {$step.tex`${scope.names[1]}`} en {$step.tex`${scope.to}`}.</>), examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '4', }, ] }, 
],
}),
migrations: [({ data, state: { length, ...state } }) => ({ data, state: { ...state, attempt: length } }), ],
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('findDiffering')
$step.checkModuleName<typeof scope>()('axes')
return (scope.attempt.isEqual(scope.expected)
)
},
})
