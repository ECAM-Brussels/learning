// Generated from VectorComponents.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import { Board, PointInput } from '@learning/components'
import { type Expression, schemas, vector } from '@learning/core'
import * as v from 'valibot'
import { AxesFigure, drawable } from './distance'
/** The data of `VectorFromPoints`: the points `A` and `B`. */
export const VectorFromPointsData = v.pipe(
  v.object({
    /** The coordinates of `A`, such as `['1', '-2']`. */
    A: schemas.point,
    /** The coordinates of `B`. */
    B: schemas.point,
    /** Whether the arrow from `A` to `B` is drawn on a grid. */
    figure: v.optional(v.boolean(), false),
  }),
  v.check(
    ({ A, B, figure }) => !figure || (drawable(A) && drawable(B)),
    'A figure needs numbers as coordinates: remove figure',
  ),
)
const makeVector = ({ attemptX, attemptY }: { attemptX: Expression<'output'>; attemptY: Expression<'output'> }) =>
  vector([attemptX, attemptY])
/**
 * Asks for the components of the vector from `A` to `B`, given their coordinates:
 * those of `B` minus those of `A`, how far to go from `A` to `B` along each axis.
 * After the coordinates subtracted the wrong way, a hint, and the question again;
 * after any other answer, the arrow is drawn above the question asked again, the coach asking to follow it from `A` to `B`,
 * or, with letters as coordinates, saying that they are those of `B` minus those of `A`.
 * Once right, the student says which mistake the first answer came from, when one gives it, then reads a tip.
 * Also a step of `VectorNorm`'s remediation.
 *
 * @example
 * <VectorFromPoints id="ab" A={['1', '-2']} B={['4', '2']} />
 * <VectorFromPoints id="ab-repere" A={['1', '-2']} B={['4', '2']} figure />
 */
export const VectorFromPoints = $step.createStep({
schema: { data: VectorFromPointsData, inputs: { attemptX: 'expr', attemptY: 'expr' } },
name: "math/geometry/VectorComponents/VectorFromPoints",
skill: "geometry/vectors/components",
compute: (v) => v.asked('AB', (scope) => {
const AB = scope.B.subtract(scope.A)
return AB
}),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Dans un repère orthonormé, on donne les points {$step.tex`A${scope.A.coordinates()}`} et {$step.tex`B${scope.B.coordinates()}`}.
    Calcule les composantes du vecteur {$step.tex`\overrightarrow{AB}`}.</p>
{(scope.figure) ? <><AxesFigure from={scope.A.N()} to={scope.B.N()} vector="\overrightarrow{AB}" names="AB" />
</> : null}
<$components.Attempt>{$step.tex`\overrightarrow{AB}`} ( {scope.fields.attemptX}{'\u202f'}; {scope.fields.attemptY} )</$components.Attempt>
</>)
},
feedback: $step.feedback({
answer: (scope) => ({ attemptX: scope.AB.components[0]!, attemptY: scope.AB.components[1]! }),
ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`\overrightarrow{AB}${makeVector(scope).coordinates()}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'reversed', when: (scope) => (makeVector(scope).isEqual(scope.A.subtract(scope.B))), hint: (scope) => <>Pour aller de {$step.tex`A`} à {$step.tex`B`}, dans quel sens avance-t-on{'\u202f'}?</>, choice: (scope) => <>J'ai soustrait les coordonnées de {$step.tex`B`} de celles de {$step.tex`A`}</>, tip: (scope) => <>Dis-toi «{'\u00a0'}arrivée moins départ{'\u00a0'}»{'\u00a0'}: les coordonnées de {$step.tex`B`} moins celles de {$step.tex`A`}.</>, examples: [{ A: ['1', '-2'], B: ['4', '2'], attemptX: '-3', attemptY: '-4', }, ] }, 
{ name: 'added', when: (scope) => (makeVector(scope).isEqual(scope.A.add(scope.B))), choice: (scope) => <>J'ai additionné les coordonnées de {$step.tex`A`} et de {$step.tex`B`}</>, tip: (scope) => <>Suis la flèche de {$step.tex`A`} à {$step.tex`B`} sur le quadrillage.</>, examples: [{ A: ['1', '-2'], B: ['4', '2'], attemptX: '5', attemptY: '0', }, ] }, 
{ name: 'copied', when: (scope) => (makeVector(scope).isEqual(scope.B)), choice: (scope) => <>J'ai recopié les coordonnées de {$step.tex`B`}</>, tip: (scope) => <>Suis la flèche de {$step.tex`A`} à {$step.tex`B`} sur le quadrillage.</>, examples: [{ A: ['1', '-2'], B: ['4', '2'], attemptX: '4', attemptY: '2', }, ] }, 
],
guides: [
{ name: 'follow-the-arrow', when: (scope) => (drawable(scope.A) && drawable(scope.B)), steps: (g) => g.say((scope) => <>Suis la flèche de {$step.tex`A`} à {$step.tex`B`}{'\u00a0'}: de combien avance-t-elle le long de chaque axe{'\u202f'}?</>).show((scope) => <><AxesFigure from={scope.A.N()} to={scope.B.N()} vector="\overrightarrow{AB}" names="AB" /></>), examples: [{ A: ['1', '-2'], B: ['4', '2'], attemptX: '1', attemptY: '1', }, ] }, 
{ name: 'end-minus-start', steps: (g) => g.say((scope) => <>Les composantes de {$step.tex`\overrightarrow{AB}`} sont les coordonnées de {$step.tex`B`} moins celles de {$step.tex`A`}.</>), examples: [{ A: ['a', 'b'], B: ['c', 'd'], attemptX: '1', attemptY: '1' }, ] }, 
],
}),
migrations: [({ data, state: { x, y, ...state } }) => ({ data, state: { ...state, attemptX: x, attemptY: y } }), ],
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('makeVector')
$step.checkModuleName<typeof scope>()('drawable')
return ([scope.attemptX.isEqual(scope.AB.components[0]!), scope.attemptY.isEqual(scope.AB.components[1]!)]
)
},
})
/** The board of an arrow from the origin to `tip`: two units beyond it on each side, as JSXGraph bounds it. */
function frameArrow([x, y]: [number, number]): [number, number, number, number] {
  return [Math.min(0, x) - 2, Math.max(0, y) + 2, Math.max(0, x) + 2, Math.min(0, y) - 2]
}
/** The arrow from the origin to the point the student places. */
const drawArrow = (tip: JXG.Point) => <Board.Arrow from={[0, 0]} to={tip} fixed />
/** The data of `VectorArrow`: the components of a vector, numbers. */
export const VectorArrowData = v.pipe(
  v.object({
    /** The components of the vector, such as `['-2', '5']`. */
    components: schemas.point,
  }),
  v.check(({ components }) => drawable(components), 'VectorArrow draws its vector: give numbers'),
)
/**
 * Asks the student to place the tip of the arrow of `\vec v`, given its components, drawn from the origin:
 * the components are how far it goes along each axis.
 * After another point, the coach names the component that doesn't match, then the question again.
 * A step of `VectorNorm`'s remediation.
 *
 * @example
 * <VectorArrow id="fleche" components={['-2', '5']} />
 */
export const VectorArrow = $step.createStep({
schema: { data: VectorArrowData, inputs: { attempt: v.tuple([v.number(), v.number()]) } },
name: "math/geometry/VectorComponents/VectorArrow",
skill: "geometry/vectors/components",
compute: (v) => v.asked('expected', (scope) => {
const expected = scope.components.N() as [number, number]
return expected
}),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Trace la flèche du vecteur {$step.tex`\vec v${scope.components.coordinates()}`} depuis l'origine{'\u00a0'}: place son extrémité.</p>
<$components.Attempt>
      <PointInput
        name="B"
        boundingBox={frameArrow(scope.expected)}
        start={[1, 1]}
        value={scope.draft.current.attempt}
        onChange={(tip) => scope.draft.set('attempt', tip)}
        readOnly={scope.draft.readOnly}
        children={drawArrow}
      /></$components.Attempt>
</>)
},
feedback: $step.feedback({
answer: (scope) => ({ attempt: scope.expected }),
guides: [
{ name: 'both-wrong', when: (scope) => (scope.attempt[0] !== scope.expected[0] && scope.attempt[1] !== scope.expected[1]), steps: (g) => g.say((scope) => <>Ni l'abscisse ni l'ordonnée de l'extrémité ne correspondent aux composantes de {$step.tex`\vec v`}.</>), examples: [{ components: ['-2', '5'], attempt: [1, 1], }, ] }, 
{ name: 'abscissa-wrong', when: (scope) => (scope.attempt[0] !== scope.expected[0]), steps: (g) => g.say((scope) => <>L'abscisse de l'extrémité ne correspond pas à la première composante de {$step.tex`\vec v`}.</>), examples: [{ components: ['-2', '5'], attempt: [1, 5], }, ] }, 
{ name: 'ordinate-wrong', steps: (g) => g.say((scope) => <>L'ordonnée de l'extrémité ne correspond pas à la seconde composante de {$step.tex`\vec v`}.</>), examples: [{ components: ['-2', '5'], attempt: [-2, 1], }, ] }, 
],
}),
migrations: [({ data, state: { tip, ...state } }) => ({ data, state: { ...state, attempt: tip } }), ],
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('frameArrow')
$step.checkModuleName<typeof scope>()('drawArrow')
return (scope.attempt.every((c, i) => c === scope.expected[i])
)
},
})
