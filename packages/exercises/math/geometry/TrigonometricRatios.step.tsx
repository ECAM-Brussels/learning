// Generated from TrigonometricRatios.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

export type Angle = 'A' | 'B'

const oppositeSide = { A: 'a', B: 'b' } as const

export const adjacent = { A: 'b', B: 'a' } as const

/**
 * The three ratios of an angle, `tan`, `sin` and `cos`, each with its function (`fn`, `\tan`), its inverse (`inverse`, `\arctan`)
 * and how the coach names it: `its` « sa tangente », `the` « la tangente ».
 */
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
  if (missing === 'c') return { ...ratios.tan, num: oppositeSide[at], den: adjacent[at] }
  if (missing === adjacent[at]) return { ...ratios.sin, num: oppositeSide[at], den: 'c' as const }
  return { ...ratios.cos, num: adjacent[at], den: 'c' as const }
}

/** What a page gives about a right triangle and one of its angles: two of its sides, the names of its vertices (`ABC` by default), and the acute angle, by its vertex (`angle="A"`). */
export const angleTriangleEntries = {
  ...vertexTriangleEntries,
  /** The names of the vertices, three capital letters, the right angle at the third: `ABC` by default. */
  vertices: v.optional(vertexTriangleEntries.vertices, 'ABC'),
  /** The acute angle, by the name of its vertex: the first or second of `vertices`, `A` or `B` by default. */
  angle: v.pipe(v.string(), v.regex(/^[A-Z]$/, 'Name the angle by its vertex, such as A')),
}

export type AngleTriangle = v.InferOutput<v.ObjectSchema<typeof angleTriangleEntries, undefined>>

/**
 * What follows from the triangle and its angle: the missing side, the names of the sides,
 * the other acute angle, and the ratio the two known sides give, with its value, such as the tangent `\frac{4}{3}`.
 * A message for the teacher instead, when the data give no such angle.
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

/** The same triangle and angle, to give to another exercise: `ask AngleRelation sameAngle(triangle)`. */
export function sameAngle(data: AngleTriangle) {
  const { a, b, c, rotation, vertices, angle } = data
  return { a, b, c, rotation, vertices, angle }
}

/** The angle at a vertex, written with a hat: `\widehat{A}`. */
export const hat = (vertex: string) => `\\widehat{${vertex}}`

/**
 * What `OppositeSide` asks about: the side opposite the vertex asked (`side`, one of `a`, `b` or `c`) and its name (`name`, `BC`),
 * the names of all sides (`sides`), the vertex (`vertex`), whether it is the right angle (`isRightAngle`),
 * and the angle the figure marks (`markedAngle`), none for the right angle.
 */
export function findOpposite(data: { vertices?: string; names?: string; vertex?: string }) {
  const [a = 'a', b = 'b', c = 'c'] = data.names ?? 'abc'
  const sides = data.vertices === undefined ? { a, b, c } : sidesJoining(data.vertices)
  const vertex = data.vertex ?? data.vertices?.[2] ?? ''
  const position = data.vertices === undefined ? 2 : data.vertices.indexOf(vertex)
  const side = (['a', 'b', 'c'] as const)[position] ?? 'c'
  return {
    sides,
    side,
    name: sides[side],
    vertex,
    isRightAngle: side === 'c',
    markedAngle: side === 'a' ? ('A' as const) : side === 'b' ? ('B' as const) : undefined,
    choices: { a: tex`${sides.a}`, b: tex`${sides.b}`, c: tex`${sides.c}` },
  }
}

/** The name of the side the student picked, such as `AB`. */
export const namePicked = (sides: Record<Side, string>, selection: string[]) =>
  sides[selection[0] as Side]

/** The two other ratios: the sine and the cosine for the tangent, offered as wrong choices. */
export const listOtherRatios = (ratio: { fn: string }) => {
  const [first, second] = Object.values(ratios).filter((other) => other.fn !== ratio.fn)
  return [first!, second!] as const
}

/**
 * What a page gives this exercise: a triangle and one of its vertices, `<OppositeSide a="3" b="4" vertices="ABC" vertex="A" />`,
 * which asks for `BC`; or a triangle whose sides are named by letters, `names="pqr"`, which asks for the hypotenuse.
 */
export const OppositeSideData = v.union([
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
 * What a page gives this exercise: a right triangle, two of its sides and an acute angle, as for `RightTriangleAngle`,
 * `<AngleRelation a="3" b="4" vertices="ABC" angle="A" />`, which asks for the relation `\tan \widehat{A} = \frac{BC}{AC}`.
 */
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

/** The triangle as `AngleTriangleData` completes it: what `sidesOfAngle` reads. */
export type AngleTriangleData = v.InferOutput<typeof AngleTriangleData>

/**
 * The relation between the angle and two sides, by their names, `\tan \widehat{A} = \frac{BC}{AC}`;
 * with `swapped`, the sides upside down, `\frac{AC}{BC}`; with `instead`, another function, `\sin \widehat{A} = \frac{BC}{AC}`.
 */
export const writeEquality = (
  data: { angle: string; sides: Record<Side, string> },
  ratio: { fn: string; num: Side; den: Side },
  { swapped = false, instead }: { swapped?: boolean; instead?: { fn: string } } = {},
) => {
  const [num, den] = swapped ? [ratio.den, ratio.num] : [ratio.num, ratio.den]
  return tex`${(instead ?? ratio).fn} ${hat(data.angle)} = \frac{${data.sides[num]}}{${data.sides[den]}}`
}
// end of helpers
import * as v from 'valibot'
import { MultipleChoice, expr, tex } from '@learning/core'
import { RightTriangleFigure, completeTriangle, known, namedTriangleEntries, sidesJoining, vertexTriangleEntries, type Side } from './RightTriangle'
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
$checkAlias<typeof scope>()('triangle')
$checkModuleName<typeof scope>()('hat')
$checkModuleName<typeof scope>()('findOpposite')
return ((scope) => ({
prompt: <>
{(scope.opposite.isRightAngle) ? <><p>Quel côté est opposé à l'angle droit{'\u202f'}?</p>
</> : <><p>Quel côté est opposé à l'angle {$tex`${hat(scope.opposite.vertex)}`}{'\u202f'}?</p>
</>}
<RightTriangleFigure
      a={scope.a}
      b={scope.b}
      c={scope.c}
      ask={scope.opposite.markedAngle}
      sides={scope.opposite.sides}
      vertices={scope.vertices}
      rotation={scope.rotation}
    />
</>,
choices: scope.opposite.choices,
answer: scope.opposite.side,
shuffle: true,
}))($flatScope({ opposite: findOpposite(scope) }, scope))
},
feedback: $feedback({
compute: (v) => v.answered('opposite', (scope) => {
const opposite = findOpposite(scope)
return opposite
}),
guides: [
{ name: 'not-through-vertex', steps: (g) => g.on('vertices').say((scope) => <>Non{'\u00a0'}: c'est {$tex`${scope.opposite.name}`}, le seul côté qui ne passe pas par {$tex`${scope.opposite.vertex}`}.</>).moveOn(), examples: [{ a: '4', b: '3', vertices: 'ABC', vertex: 'A', selection: ['c'] }, ] }, 
{ name: 'side-of-right-angle', steps: (g) => g.say((scope) => <>Non{'\u00a0'}: {$tex`${namePicked(scope.opposite.sides, scope.selection)}`} est un côté de l'angle droit.</>).moveOn(), examples: [{ a: '3', b: '4', names: 'pqr', selection: ['a'] }, ] }, 
],
}),
})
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
$checkAlias<typeof scope>()('triangle')
$checkModuleName<typeof scope>()('hat')
$checkModuleName<typeof scope>()('writeEquality')
$checkModuleName<typeof scope>()('listOtherRatios')
return ((scope) => ({
prompt: <>
<p>Quelle égalité relie l'angle {$tex`${hat(scope.angle)}`} aux deux côtés connus{'\u202f'}?</p>
<RightTriangleFigure a={scope.a} b={scope.b} c={scope.c} ask={scope.at} sides={scope.sides} vertices={scope.vertices} rotation={scope.rotation} />
</>,
choices: 
    {
      right: writeEquality(scope, scope.ratio),
      swapped: writeEquality(scope, scope.ratio, { swapped: true }),
      other: writeEquality(scope, scope.ratio, { instead: scope.otherRatios[0] }),
      another: writeEquality(scope, scope.ratio, { instead: scope.otherRatios[1] }),
    },
answer: 'right' as const,
shuffle: true,
}))($flatScope({ otherRatios: listOtherRatios(scope.ratio) }, scope))
},
feedback: $feedback({
guides: [
{ name: 'sides-of-angle', steps: (g) => g.say((scope) => <>Repérons d'abord les côtés vus de l'angle {$tex`${hat(scope.angle)}`}.</>).use(sidesOfAngle).say((scope) => <>Avec ces côtés, choisis à nouveau l'égalité.</>), examples: [{ a: '4', b: '3', angle: 'A', selection: ['swapped'] }, ] }, 
],
}),
})
/**
 * The sides of a right triangle seen from its acute angle:
 * the student picks the side opposite the angle, then the hypotenuse, opposite the right angle,
 * the side left being adjacent.
 */
export const sidesOfAngle: $Fragment<$Expanded<AngleTriangleData>> = (sidesOfAngle) => sidesOfAngle.ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, rotation: scope.rotation, vertices: scope.vertices, vertex: scope.angle })).say((scope) => <>Puis l'hypoténuse.</>).ask(OppositeSide, (scope) => ({ a: scope.a, b: scope.b, c: scope.c, rotation: scope.rotation, vertices: scope.vertices, vertex: scope.vertices.charAt(2) })).say((scope) => <>Le côté qui reste, {$tex`${scope.sides[adjacent[scope.at]]}`}, est donc adjacent à {$tex`${hat(scope.angle)}`}.</>)
$checkModuleName<AngleTriangleData>()('adjacent')
$checkModuleName<AngleTriangleData>()('hat')
