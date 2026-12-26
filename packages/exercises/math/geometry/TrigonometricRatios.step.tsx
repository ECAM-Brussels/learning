// Generated from TrigonometricRatios.step by @learning/step: edit that file, then run `bun run steps`.
import { checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { MultipleChoice, tex } from '@learning/core'
import * as v from 'valibot'
import { RightTriangleFigure, type Side } from './RightTriangle'
import {
  AngleTriangleData,
  OppositeSideData,
  adjacent,
  findOpposite,
  hat,
  ratios,
  relate,
} from './TrigonometricRatios.helpers'
/**
 * Asks which side of a right triangle is opposite one of its vertices, `vertex`:
 * an acute angle, whose opposite side its sine and tangent use,
 * or the right angle, at the third vertex, opposite the hypotenuse.
 * With sides named by letters (`names`) rather than vertices, it asks for the side opposite the right angle.
 * After a wrong pick, it names the side, the one that doesn't pass through the vertex,
 * or says that the side picked is one of the right angle, then goes on with its children.
 * A step of the remediation of `RightTriangleAngle`, and of `Pythagoras` for the hypotenuse.
 *
 * @example
 * <OppositeSide a="4" b="3" vertices="ABC" vertex="A" />
 * <OppositeSide a="3" b="4" names="pqr" />
 */
export const OppositeSide = $createDerivedStep(MultipleChoice, {
schema: OppositeSideData,
name: "math/geometry/TrigonometricRatios/OppositeSide",
skill: (scope) => ((scope.vertices === undefined ? 'geometry/pythagoras' : 'geometry/trigonometry/ratios')),
data: (scope) => {
$checkModuleName<typeof scope>()('hat')
$checkModuleName<typeof scope>()('tex')
$checkModuleName<typeof scope>()('findOpposite')
return ((scope) => ({
prompt: <>
{(scope.found.position !== 2) ? <><p>Quel côté est opposé à l'angle {$tex`${hat(scope.vertex ?? '')}`}{'\u202f'}?</p>
</> : <><p>Quel côté est opposé à l'angle droit{'\u202f'}?</p>
</>}
<RightTriangleFigure
      a={scope.a}
      b={scope.b}
      c={scope.c}
      ask={scope.found.position === 0 ? 'A' : scope.found.position === 1 ? 'B' : undefined}
      sides={scope.found.sides}
      vertices={scope.vertices}
      rotation={scope.rotation}
    />
</>,
choices: { a: tex`${scope.found.sides.a}`, b: tex`${scope.found.sides.b}`, c: tex`${scope.found.sides.c}` },
answer: (['a', 'b', 'c'] as const)[scope.found.position]!,
shuffle: true,
}))($flatScope({ found: findOpposite(scope) }, scope))
},
feedback: $feedback({
compute: (v) => v.answered('found', (scope) => {
const found = findOpposite(scope)
return found
}),
guides: [
{ name: 'not-through-vertex', steps: (g) => g.on('vertices').say((scope) => <>Non{'\u00a0'}: c'est {$tex`${scope.found.sides[(['a', 'b', 'c'] as const)[scope.found.position]!]}`}, le seul côté qui ne passe pas par {$tex`${(scope.vertex ?? scope.vertices[2])}`}.</>).moveOn(), examples: [{ a: '4', b: '3', vertices: 'ABC', vertex: 'A', selection: ['c'] }, ] }, 
{ name: 'side-of-right-angle', steps: (g) => g.say((scope) => <>Non{'\u00a0'}: {$tex`${scope.found.sides[scope.selection[0] as Side]}`} est un côté de l'angle droit.</>).moveOn(), examples: [{ a: '3', b: '4', names: 'pqr', selection: ['a'] }, ] }, 
],
}),
})
/**
 * The sides of a right triangle seen from its acute angle:
 * the student picks the side opposite the angle, then the hypotenuse, opposite the right angle,
 * the side left being adjacent.
 */
export const sidesOfAngle: $Fragment<v.InferOutput<typeof AngleTriangleData>> = (g) => g.ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, rotation: scope.rotation, vertices: scope.vertices, vertex: scope.angle })).say((scope) => <>Puis l'hypoténuse.</>).ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, rotation: scope.rotation, vertices: scope.vertices, vertex: scope.vertices.charAt(2) })).say((scope) => <>Le côté qui reste, {$tex`${scope.sides[adjacent[scope.at]]}`}, est donc adjacent à {$tex`${hat(scope.angle)}`}.</>)
$checkModuleName<v.InferOutput<typeof AngleTriangleData>>()('adjacent')
$checkModuleName<v.InferOutput<typeof AngleTriangleData>>()('hat')
/**
 * Asks which equality relates an acute angle of a right triangle to its two known sides:
 * the right ratio among the other two with the same sides, and the right one with the sides swapped.
 * After a wrong pick, the student picks the sides seen from the angle (`sidesOfAngle`), then the equality again;
 * after the right one, it goes on with its children.
 * A step of `RightTriangleAngle`'s remediation, that could also be asked on its own.
 *
 * @example
 * <AngleRelation a="4" b="3" angle="A" />
 */
export const AngleRelation = $createDerivedStep(MultipleChoice, {
schema: AngleTriangleData,
name: "math/geometry/TrigonometricRatios/AngleRelation",
skill: "geometry/trigonometry/ratios",
data: (scope) => {
$checkModuleName<typeof scope>()('hat')
$checkModuleName<typeof scope>()('relate')
$checkModuleName<typeof scope>()('ratios')
return ((scope) => ({
prompt: <>
<p>Quelle égalité relie l'angle {$tex`${hat(scope.angle)}`} aux deux côtés connus{'\u202f'}?</p>
<RightTriangleFigure a={scope.a} b={scope.b} c={scope.c} ask={scope.at} sides={scope.sides} vertices={scope.vertices} rotation={scope.rotation} />
</>,
choices: 
    {
      right: relate(scope, scope.ratio.fn, scope.ratio.num, scope.ratio.den),
      swapped: relate(scope, scope.ratio.fn, scope.ratio.den, scope.ratio.num),
      other: relate(scope, scope.others[0]!.fn, scope.ratio.num, scope.ratio.den),
      another: relate(scope, scope.others[1]!.fn, scope.ratio.num, scope.ratio.den),
    },
answer: 'right' as const,
shuffle: true,
}))($flatScope({ others: Object.values(ratios).filter((other) => other.fn !== scope.ratio.fn) }, scope))
},
feedback: $feedback({
guides: [
{ name: 'sides-of-angle', steps: (g) => g.say((scope) => <>Repérons d'abord les côtés vus de l'angle {$tex`${hat(scope.angle)}`}.</>).use(sidesOfAngle).say((scope) => <>Avec ces côtés, choisis à nouveau l'égalité.</>), examples: [{ a: '4', b: '3', angle: 'A', selection: ['swapped'] }, ] }, 
],
}),
})
