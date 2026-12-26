// Generated from VectorNorm.step by @learning/step: edit that file, then run `bun run steps`.
import { checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { gives, vector } from '@learning/core'
import { AxesFigure, drawable, rightTriangleScaffold } from './distance'
import { VectorArrow } from './VectorComponents'
import { VectorNormData, addComponents, distance } from './VectorNorm.helpers'
/**
 * Asks for the exact norm of a vector of the plane,
 * given by its `components`, or as the vector from `A` to `B`, whose coordinates are given.
 * Its scaffolding is part of its data, as for `CoordinatePythagoras`:
 * the vector drawn in a coordinate system (by default when their coordinates are numbers, or `figure={false}`),
 * `triangle` the right triangle whose hypotenuse it is, `legs` the lengths of its sides.
 * After a near miss, the square root forgotten or negative, a hint, and the question again;
 * a second near miss goes to the scaffold.
 * After any other answer, the student places the tip of the arrow from the origin (`VectorArrow`)
 * when the vector, given by its components, isn't drawn,
 * then builds the right triangle whose hypotenuse is the arrow (`rightTriangleScaffold`), then the question again.
 * Once right, the student says which mistake the first answer came from, when one gives it, then reads a tip.
 *
 * @example
 * <VectorNorm id="norme" components={['-2', '5']} triangle />
 * <VectorNorm id="norme-ab" A={['1', '-2']} B={['4', '2']} />
 * <VectorNorm id="norme-coordonnees" components={['6', '2']} figure={false} />
 * With letters as components or coordinates, nothing is drawn, and the remediation skips the figure.
 */
export const VectorNorm = $createStep({
schema: { data: VectorNormData, inputs: { attempt: 'exact' } },
name: "math/geometry/VectorNorm",
skill: "geometry/vectors/norm",
compute: (v) => v.asked('from', (scope) => {
const from = scope.A ?? vector(['0', '0'])
return from
}).asked('to', (scope) => {
const to = scope.B ?? scope.components ?? scope.from
return to
}).asked('expected', (scope) => {
const expected = scope.to.subtract(scope.from).norm()
return expected
}).asked('name', (scope) => {
const name = scope.A ? '\\overrightarrow{AB}' : '\\vec v'
return name
}).asked('byPoints', (scope) => {
const byPoints = scope.components === undefined
return byPoints
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
{(scope.A) ? <><p>Dans un repère orthonormé, on donne les points {$tex`A${scope.from.coordinates()}`} et {$tex`B${scope.to.coordinates()}`}.
      Calcule la valeur exacte de la norme du vecteur {$tex`\overrightarrow{AB}`}.</p>
</> : (scope.figure) ? <><p>Calcule la valeur exacte de la norme du vecteur {$tex`\vec v`} représenté ci-dessous.</p>
</> : (scope.components) ? <><p>Calcule la valeur exacte de la norme du vecteur {$tex`\vec v${scope.components.coordinates()}`}.</p>
</> : null}
{(scope.figure) ? <><AxesFigure
        from={scope.from.N()}
        to={scope.to.N()}
        vector={scope.name}
        names={scope.A ? 'ABC' : undefined}
        triangle={scope.triangle}
        legs={scope.legs}
      />
</> : null}
<$Attempt>{$tex`\|${scope.name}\| =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attempt: scope.expected }),
correctExamples: [{ components: ['3', '4'], attempt: '\\sqrt{25}' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$tex`\|${scope.name}\| = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'components-added', possible: (scope) => (!scope.byPoints), when: (scope) => (gives(scope.attempt, addComponents(scope.components!), { except: scope.expected })), choice: (scope) => <>J'ai additionné les composantes au lieu de leurs carrés</>, tip: (scope) => <>Dessine la flèche et son triangle rectangle, puis écris Pythagore avec ses côtés.</>, examples: [{ components: ['3', '4'], attempt: '7' }, ] }, 
{ ...distance.lengths, possible: (scope) => (scope.byPoints), examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '7' }, ] }, 
{ ...distance.square, examples: [{ components: ['-3', '4'], attempt: '\\sqrt{7}' }, ] }, 
{ ...distance.sum, possible: (scope) => (scope.byPoints), examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '\\sqrt{41}' }, ] }, 
{ ...distance.root, examples: [{ components: ['3', '4'], attempt: '25' }, ] }, 
{ ...distance.originB, possible: (scope) => (scope.byPoints), examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '\\sqrt{20}' }, ] }, 
{ ...distance.originA, possible: (scope) => (scope.byPoints), examples: [{ A: ['1', '-2'], B: ['4', '2'], attempt: '\\sqrt{5}' }, ] }, 
{ ...distance.negative, examples: [{ components: ['3', '4'], attempt: '-5' }, ] }, 
],
guides: [
{ name: 'right-triangle', steps: (g) => g.choose([{ name: 'arrow', steps: (b) => b.on('arrow', (scope) => (scope.components && !scope.figure && drawable(scope.components) ? scope.components : null)).say((scope) => <>Représentons {$tex`\vec v`} dans un repère.</>).ask(VectorArrow, (scope) => ({ components: scope.arrow })) }, ]).choose([{ name: 'naming', when: (scope) => (scope.A === undefined), steps: (b) => b.say((scope) => <>Appelons A l'origine et B l'extrémité de la flèche.</>) }, ]).use(rightTriangleScaffold).say((scope) => <>C'est la norme de {$tex`${scope.name}`}.</>), examples: [{ components: ['3', '4'], attempt: '6' }, { A: ['1', '-2'], B: ['4', '2'], attempt: '6' }, ] }, 
],
}),
migrations: [({ data, state: { norm, ...state } }) => ({ data, state: { ...state, attempt: norm } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('vector')
$checkModuleName<typeof scope>()('gives')
$checkModuleName<typeof scope>()('addComponents')
$checkModuleName<typeof scope>()('drawable')
return (scope.attempt.isEqual(scope.expected)
)
},
})
