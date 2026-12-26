// Generated from VectorComponents.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: two points, `<VectorFromPoints A={['1', '-2']} B={['4', '3']} />`,
 * which asks for the components of the vector from `A` to `B`, `(3 ; 5)`, and `figure` to draw its arrow on a grid.
 */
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

/** Whether the student's two components are those of the vector expected. */
export const gaveVector = (
  { attemptX, attemptY }: { attemptX: Expression<'output'>; attemptY: Expression<'output'> },
  expected: Vector,
) => vector([attemptX, attemptY]).isEqual(expected)

/** Whether the point the student placed on the grid is the one expected. */
export const samePoint = (placed: [number, number], expected: [number, number]) =>
  placed[0] === expected[0] && placed[1] === expected[1]

/** The part of the plane the grid shows for an arrow from the origin to a point: two squares beyond them on each side. */
export function frameArrow([x, y]: [number, number]): [number, number, number, number] {
  return [Math.min(0, x) - 2, Math.max(0, y) + 2, Math.max(0, x) + 2, Math.min(0, y) - 2]
}

/** Draws the arrow from the origin to the point the student places, which follows it as it moves. */
export const drawArrow = (tip: JXG.Point) => <Board.Arrow from={[0, 0]} to={tip} fixed />

/** What a page gives this exercise: the components of a vector, numbers, `<VectorArrow components={['-2', '5']} />`, which asks to draw its arrow. */
export const VectorArrowData = v.pipe(
  v.object({
    /** The components of the vector, such as `['-2', '5']`. */
    components: schemas.point,
  }),
  v.check(({ components }) => drawable(components), 'VectorArrow draws its vector: give numbers'),
)
// end of helpers
import * as v from 'valibot'
import { PointInput, Board } from '@learning/components'
import { vector, type Expression, schemas, type Vector } from '@learning/core'
import { AxesFigure, drawable } from './distance'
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
export const VectorFromPoints = $createStep({
schema: { data: VectorFromPointsData, inputs: { attemptX: 'expr', attemptY: 'expr' } },
name: "math/geometry/VectorComponents/VectorFromPoints",
skill: "geometry/vectors/components",
compute: (v) => v.asked('AB', (scope) => {
const AB = scope.B.subtract(scope.A)
return AB
}).asked('expectedX', (scope) => {
const expectedX = scope.AB.components[0]!
return expectedX
}).asked('expectedY', (scope) => {
const expectedY = scope.AB.components[1]!
return expectedY
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Dans un repère orthonormé, on donne les points {$tex`A${scope.A.coordinates()}`} et {$tex`B${scope.B.coordinates()}`}. Calcule les composantes du vecteur {$tex`\overrightarrow{AB}`}.</p>
{(scope.figure) ? <><AxesFigure from={scope.A.N()} to={scope.B.N()} vector="\overrightarrow{AB}" names="AB" />
</> : null}
<$Attempt>{$tex`\overrightarrow{AB}`} ( {scope.fields.attemptX}{'\u202f'}; {scope.fields.attemptY} )</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attemptX: scope.expectedX, attemptY: scope.expectedY }),
ask: (scope) => <>Tu avais d'abord trouvé {$tex`\overrightarrow{AB}${vector([scope.attemptX, scope.attemptY]).coordinates()}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'reversed', when: (scope) => (gaveVector({ attemptX: scope.attemptX, attemptY: scope.attemptY }, scope.A.subtract(scope.B))), description: (scope) => <>J'ai soustrait les coordonnées de {$tex`B`} de celles de {$tex`A`}</>, hint: (scope) => <>Pour aller de {$tex`A`} à {$tex`B`}, dans quel sens avance-t-on{'\u202f'}?</>, tip: (scope) => <>Dis-toi «{'\u00a0'}arrivée moins départ{'\u00a0'}»{'\u00a0'}: les coordonnées de {$tex`B`} moins celles de {$tex`A`}.</>, examples: [{ A: ['1', '-2'], B: ['4', '2'], attemptX: '-3', attemptY: '-4', }, ] }, 
{ name: 'added', when: (scope) => (gaveVector({ attemptX: scope.attemptX, attemptY: scope.attemptY }, scope.A.add(scope.B))), description: (scope) => <>J'ai additionné les coordonnées de {$tex`A`} et de {$tex`B`}</>, tip: (scope) => <>Suis la flèche de {$tex`A`} à {$tex`B`} sur le quadrillage.</>, examples: [{ A: ['1', '-2'], B: ['4', '2'], attemptX: '5', attemptY: '0', }, ] }, 
{ name: 'copied', when: (scope) => (gaveVector({ attemptX: scope.attemptX, attemptY: scope.attemptY }, scope.B)), description: (scope) => <>J'ai recopié les coordonnées de {$tex`B`}</>, tip: (scope) => <>Suis la flèche de {$tex`A`} à {$tex`B`} sur le quadrillage.</>, examples: [{ A: ['1', '-2'], B: ['4', '2'], attemptX: '4', attemptY: '2', }, ] }, 
],
guides: [
{ name: 'follow-the-arrow', when: async (scope) => ((await Promise.resolve(drawable(scope.A))) && (await Promise.resolve(drawable(scope.B)))), steps: (g) => g.say((scope) => <>Suis la flèche de {$tex`A`} à {$tex`B`}{'\u00a0'}: de combien avance-t-elle le long de chaque axe{'\u202f'}?</>).show((scope) => <><AxesFigure from={scope.A.N()} to={scope.B.N()} vector="\overrightarrow{AB}" names="AB" /></>), examples: [{ A: ['1', '-2'], B: ['4', '2'], attemptX: '1', attemptY: '1', }, ] }, 
{ name: 'end-minus-start', steps: (g) => g.say((scope) => <>Les composantes de {$tex`\overrightarrow{AB}`} sont les coordonnées de {$tex`B`} moins celles de {$tex`A`}.</>), examples: [{ A: ['a', 'b'], B: ['c', 'd'], attemptX: '1', attemptY: '1' }, ] }, 
],
}),
migrations: [({ data, state: { x, y, ...state } }) => ({ data, state: { ...state, attemptX: x, attemptY: y } }), ],
grade: async (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('vector')
$checkModuleName<typeof scope>()('gaveVector')
$checkModuleName<typeof scope>()('drawable')
return ((await Promise.resolve(scope.attemptX.isEqual(scope.expectedX))) && (await Promise.resolve(scope.attemptY.isEqual(scope.expectedY)))
)
},
})
/**
 * Asks the student to place the tip of the arrow of `\vec v`, given its components, drawn from the origin:
 * the components are how far it goes along each axis.
 * After another point, the coach names the component that doesn't match, then the question again.
 * A step of `VectorNorm`'s remediation.
 *
 * @example
 * <VectorArrow id="fleche" components={['-2', '5']} />
 */
export const VectorArrow = $createStep({
schema: { data: VectorArrowData, inputs: { attempt: v.tuple([v.number(), v.number()]) } },
name: "math/geometry/VectorComponents/VectorArrow",
skill: "geometry/vectors/components",
compute: (v) => v.asked('expected', (scope) => {
const expected = scope.components.N() as [number, number]
return expected
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Trace la flèche du vecteur {$tex`\vec v${scope.components.coordinates()}`} depuis l'origine{'\u00a0'}: place son extrémité.</p>
<$Attempt>
      <PointInput
        name="B"
        boundingBox={frameArrow(scope.expected)}
        start={[1, 1]}
        value={scope.draft.current.attempt}
        onChange={(tip) => scope.draft.set('attempt', tip)}
        readOnly={scope.draft.readOnly}
        children={drawArrow}
      /></$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('abscissaWrong', (scope) => {
const abscissaWrong = scope.attempt[0] !== scope.expected[0]
return abscissaWrong
}).answered('ordinateWrong', (scope) => {
const ordinateWrong = scope.attempt[1] !== scope.expected[1]
return ordinateWrong
}),
guides: [
{ name: 'both-wrong', when: (scope) => (scope.abscissaWrong && scope.ordinateWrong), steps: (g) => g.say((scope) => <>Ni l'abscisse ni l'ordonnée de l'extrémité ne correspondent aux composantes de {$tex`\vec v`}.</>), examples: [{ components: ['-2', '5'], attempt: [1, 1], }, ] }, 
{ name: 'abscissa-wrong', steps: (g) => g.on('abscissaWrong').say((scope) => <>L'abscisse de l'extrémité ne correspond pas à la première composante de {$tex`\vec v`}.</>), examples: [{ components: ['-2', '5'], attempt: [1, 5], }, ] }, 
{ name: 'ordinate-wrong', steps: (g) => g.say((scope) => <>L'ordonnée de l'extrémité ne correspond pas à la seconde composante de {$tex`\vec v`}.</>), examples: [{ components: ['-2', '5'], attempt: [-2, 1], }, ] }, 
],
}),
migrations: [({ data, state: { tip, ...state } }) => ({ data, state: { ...state, attempt: tip } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('frameArrow')
$checkModuleName<typeof scope>()('drawArrow')
$checkModuleName<typeof scope>()('samePoint')
return (samePoint(scope.attempt, scope.expected)
)
},
})
