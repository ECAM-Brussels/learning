// Generated from TrigonometricRatios.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import { expr, MultipleChoice, tex } from '@learning/core'
import * as v from 'valibot'
import {
  completeTriangle,
  known,
  namedTriangleEntries,
  RightTriangleFigure,
  sidesJoining,
  vertexTriangleEntries,
  type Side,
} from './RightTriangle'
type Angle = 'A' | 'B'
const opposite = { A: 'a', B: 'b' } as const
const adjacent = { A: 'b', B: 'a' } as const
/** Each ratio of an angle, with its inverse function and how a sentence names it, « sa tangente », « la tangente ». */
export const ratios = {
  tan: { fn: '\\tan', inverse: '\\arctan', its: 'sa tangente', the: 'la tangente' },
  sin: { fn: '\\sin', inverse: '\\arcsin', its: 'son sinus', the: 'le sinus' },
  cos: { fn: '\\cos', inverse: '\\arccos', its: 'son cosinus', the: 'le cosinus' },
} as const
/**
 * The ratio the two known sides give for the angle at `at`, the side `missing` being unknown:
 * the tangent without the hypotenuse, the sine without the adjacent side, the cosine without the opposite one.
 */
function chooseRatio(missing: Side, at: Angle) {
  if (missing === 'c') return { ...ratios.tan, num: opposite[at], den: adjacent[at] }
  if (missing === adjacent[at]) return { ...ratios.sin, num: opposite[at], den: 'c' as const }
  return { ...ratios.cos, num: adjacent[at], den: 'c' as const }
}
/** A right triangle, two of its sides, and one of its acute angles, by the name of its vertex. */
export const angleTriangleEntries = {
  ...vertexTriangleEntries,
  /** The names of the vertices, three capital letters, the right angle at the third: `ABC` by default. */
  vertices: v.optional(vertexTriangleEntries.vertices, 'ABC'),
  /** The acute angle, by the name of its vertex: the first or second of `vertices`, `A` or `B` by default. */
  angle: v.pipe(v.string(), v.regex(/^[A-Z]$/, 'Name the angle by its vertex, such as A')),
}
type AngleTriangle = v.InferOutput<v.ObjectSchema<typeof angleTriangleEntries, undefined>>
/**
 * What follows from a triangle and its angle, filled in once by its schema:
 * the side left out, the names of the sides, whether the angle is at the first vertex (`A`) or the second (`B`),
 * the other acute angle, and the ratio the known sides give, with its value.
 * A message instead, when the data give no such angle.
 */
export function completeAngle<T extends AngleTriangle>(value: T) {
  const triangle = completeTriangle(value)
  if (triangle === undefined) return 'Give exactly two of the sides a, b and c'
  const position = value.vertices.indexOf(value.angle)
  if (position !== 0 && position !== 1)
    return `The angle is at ${value.vertices[0]} or ${value.vertices[1]}, an acute angle`
  const at: Angle = position === 0 ? 'A' : 'B'
  const ratio = chooseRatio(triangle.missing, at)
  return {
    ...triangle,
    at,
    other: value.vertices[1 - position]!,
    ratio: { ...ratio, value: expr(`\\frac{${ratio.num}}{${ratio.den}}`).subs(known(triangle)) },
  }
}
/** The props that give another step the same triangle and angle. */
export function sameAngle(data: AngleTriangle) {
  const { a, b, c, rotation, vertices, angle } = data
  return { a, b, c, rotation, vertices, angle }
}
const hat = (vertex: string) => `\\widehat{${vertex}}`
/** The names of the sides and the position of the vertex asked, 2 for the right angle, of `OppositeSide`'s data. */
function findOpposite(data: { vertices?: string; names?: string; vertex?: string }) {
  if (data.vertices === undefined) {
    const [a = 'a', b = 'b', c = 'c'] = data.names ?? 'abc'
    return { sides: { a, b, c }, position: 2 }
  }
  return {
    sides: sidesJoining(data.vertices),
    position: data.vertices.indexOf(data.vertex ?? data.vertices[2]!),
  }
}
/** The data of `OppositeSide`: a triangle with its vertices named and one of them, or its sides named by letters. */
const OppositeSideData = v.union([
  v.pipe(
    v.object({
      ...vertexTriangleEntries,
      /** The vertex, one of `vertices`. */
      vertex: v.pipe(v.string(), v.regex(/^[A-Z]$/, 'Name the vertex by its letter, such as A')),
    }),
    v.check(({ vertices, vertex }) => vertices.includes(vertex), 'The vertex is one of vertices'),
  ),
  v.object({ ...namedTriangleEntries, vertex: v.optional(v.undefined()) }),
])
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
export const OppositeSide = $step.createDerivedStep(MultipleChoice, {
schema: OppositeSideData,
name: "math/geometry/TrigonometricRatios/OppositeSide",
skill: (scope) => ((scope.vertices === undefined ? 'geometry/pythagoras' : 'geometry/trigonometry/ratios')),
data: (scope) => {
$step.checkModuleName<typeof scope>()('hat')
$step.checkModuleName<typeof scope>()('tex')
$step.checkModuleName<typeof scope>()('findOpposite')
return ((scope) => ({
prompt: <>
{(scope.found.position !== 2) ? <><p>Quel côté est opposé à l'angle {$step.tex`${hat(scope.vertex ?? '')}`}{'\u202f'}?</p>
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
}))($step.flatScope({ found: findOpposite(scope) }, scope))
},
feedback: $step.feedback({
compute: (v) => v.answered('found', (scope) => {
const found = findOpposite(scope)
return found
}),
guides: [
{ name: 'not-through-vertex', steps: (g) => g.on('vertices').say((scope) => <>Non{'\u00a0'}: c'est {$step.tex`${scope.found.sides[(['a', 'b', 'c'] as const)[scope.found.position]!]}`}, le seul côté qui ne passe pas par {$step.tex`${(scope.vertex ?? scope.vertices[2])}`}.</>).moveOn(), examples: [{ a: '4', b: '3', vertices: 'ABC', vertex: 'A', selection: ['c'] }, ] }, 
{ name: 'side-of-right-angle', steps: (g) => g.say((scope) => <>Non{'\u00a0'}: {$step.tex`${scope.found.sides[scope.selection[0] as Side]}`} est un côté de l'angle droit.</>).moveOn(), examples: [{ a: '3', b: '4', names: 'pqr', selection: ['a'] }, ] }, 
],
}),
})
/** The data of `AngleRelation`: a right triangle, two of its sides and the acute angle, as for `RightTriangleAngle`. */
export const AngleTriangleData = v.pipe(
  v.object(angleTriangleEntries),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeAngle(value)
    if (typeof triangle === 'string') {
      addIssue({ message: triangle })
      return NEVER
    }
    return triangle
  }),
)
/**
 * The sides of a right triangle seen from its acute angle:
 * the student picks the side opposite the angle, then the hypotenuse, opposite the right angle,
 * the side left being adjacent.
 */
export const sidesOfAngle: $step.Fragment<v.InferOutput<typeof AngleTriangleData>> = (g) => g.ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, rotation: scope.rotation, vertices: scope.vertices, vertex: scope.angle })).say((scope) => <>Puis l'hypoténuse.</>).ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, rotation: scope.rotation, vertices: scope.vertices, vertex: scope.vertices.charAt(2) })).say((scope) => <>Le côté qui reste, {$step.tex`${scope.sides[adjacent[scope.at]]}`}, est donc adjacent à {$step.tex`${hat(scope.angle)}`}.</>)
$step.checkModuleName<v.InferOutput<typeof AngleTriangleData>>()('adjacent')
$step.checkModuleName<v.InferOutput<typeof AngleTriangleData>>()('hat')
/** An equality between `fn` of the angle and a ratio of two sides, by their names. */
const relate = (data: { angle: string; sides: Record<Side, string> }, fn: string, num: Side, den: Side) =>
  tex`${fn} ${hat(data.angle)} = \frac{${data.sides[num]}}{${data.sides[den]}}`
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
export const AngleRelation = $step.createDerivedStep(MultipleChoice, {
schema: AngleTriangleData,
name: "math/geometry/TrigonometricRatios/AngleRelation",
skill: "geometry/trigonometry/ratios",
data: (scope) => {
$step.checkModuleName<typeof scope>()('hat')
$step.checkModuleName<typeof scope>()('relate')
$step.checkModuleName<typeof scope>()('ratios')
return ((scope) => ({
prompt: <>
<p>Quelle égalité relie l'angle {$step.tex`${hat(scope.angle)}`} aux deux côtés connus{'\u202f'}?</p>
<RightTriangleFigure a={scope.a} b={scope.b} c={scope.c} ask={scope.at} sides={scope.sides} vertices={scope.vertices} rotation={scope.rotation} />
</>,
choices: 
    {
      right: relate(scope, scope.ratio.fn, scope.ratio.num, scope.ratio.den),
      swapped: relate(scope, scope.ratio.fn, scope.ratio.den, scope.ratio.num),
      other: relate(scope, scope.others[0]!.fn, scope.ratio.num, scope.ratio.den),
      another: relate(scope, scope.others[1]!.fn, scope.ratio.num, scope.ratio.den),
    },
answer: 'right',
shuffle: true,
}))($step.flatScope({ others: Object.values(ratios).filter((other) => other.fn !== scope.ratio.fn) }, scope))
},
feedback: $step.feedback({
guides: [
{ name: 'sides-of-angle', steps: (g) => g.say((scope) => <>Repérons d'abord les côtés vus de l'angle {$step.tex`${hat(scope.angle)}`}.</>).use(sidesOfAngle).say((scope) => <>Avec ces côtés, choisis à nouveau l'égalité.</>), examples: [{ a: '4', b: '3', angle: 'A', selection: ['swapped'] }, ] }, 
],
}),
})
