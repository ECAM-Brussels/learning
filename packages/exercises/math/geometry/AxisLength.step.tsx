// Generated from AxisLength.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { NegativeHint } from './Pythagoras'
import { AxisLengthData, coordinate, findAxis } from './AxisLength.helpers'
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
export const AxisLength = $createStep({
schema: { data: AxisLengthData, inputs: { attempt: 'exact' } },
name: "math/geometry/CoordinatePythagoras/AxisLength",
skill: "geometry/distance",
compute: (v) => v.asked('axis', (scope) => {
const axis = findAxis(scope.P, scope.Q)
return axis
}).asked('coordinateP', (scope) => {
const coordinateP = coordinate(scope.P, scope.axis)
return coordinateP
}).asked('coordinateQ', (scope) => {
const coordinateQ = coordinate(scope.Q, scope.axis)
return coordinateQ
}).asked('expected', (scope) => {
const expected = scope.coordinateQ.subtract(scope.coordinateP).abs()
return expected
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>On donne {$tex`${scope.names[0]} ${scope.P.coordinates()}`} et {$tex`${scope.names[1]} ${scope.Q.coordinates()}`}. Calcule la longueur {$tex`${scope.names}`}.</p>
<$Attempt>{$tex`${scope.names} =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attempt: scope.expected }),
ask: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.names} = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'added', when: (scope) => (scope.attempt.isEqual(scope.coordinateQ.add(scope.coordinateP).abs())), choice: (scope) => <>J'ai additionné les {scope.axis.coordinates}</>, tip: (scope) => <>Compte les carreaux entre les deux points sur la figure.</>, examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '5', }, ] }, 
{ name: 'reversed', when: (scope) => (scope.attempt.isEqual(scope.expected.negate())), hint: (scope) => <><NegativeHint /></>, choice: (scope) => <>J'ai soustrait dans le mauvais ordre</>, tip: (scope) => <>Soustrais toujours la plus petite coordonnée de la plus grande.</>, examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '-3', }, ] }, 
],
guides: [
{ name: 'on-the-axis', steps: (g) => g.say((scope) => <>Sur {scope.axis.name}, {$tex`${scope.names[0]}`} est en {$tex`${scope.coordinateP}`} et {$tex`${scope.names[1]}`} en {$tex`${scope.coordinateQ}`}.</>), examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], attempt: '4', }, ] }, 
],
}),
migrations: [({ data, state: { length, ...state } }) => ({ data, state: { ...state, attempt: length } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('findAxis')
$checkModuleName<typeof scope>()('coordinate')
return (scope.attempt.isEqual(scope.expected)
)
},
})
