// Generated from RemarkableIdentity.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: a polynomial and the identity it is,
 * `<RemarkableIdentity expr="x^2 - 9" identity="a^2 - b^2" />`, which asks for `a = x` and `b = 3`.
 */
export const RemarkableIdentityData = {
  /** The polynomial, such as `x^2 - 9`. */
  expr: 'expr',
  /** The identity, written in `a` and `b`, such as `a^2 - b^2` or `a^2 + 2ab + b^2`. */
  identity: 'expr',
} as const

const pairs = [
  ['a', 'b'],
  ['u', 'v'],
  ['p', 'q'],
  ['A', 'B'],
] as const

/**
 * The two letters that name the identity's terms, given the letters of the polynomial:
 * `a` and `b`, unless the polynomial already uses one of them, as `x^2 - a^2` does: then `u` and `v`, or `p` and `q`.
 *
 * @example
 * identityLetters(['x']) // ['a', 'b']
 * identityLetters(['a', 'x']) // ['u', 'v']
 */
export function identityLetters(unknowns: readonly string[]) {
  return pairs.find((pair) => pair.every((l) => !unknowns.includes(l))) ?? pairs[0]
}

/** The identity, written with the letters `identityLetters` chooses: `u^2 - v^2` for `x^2 - a^2`, `a^2 - b^2` for `x^2 - 9`. */
export function identityFor(identity: Expression<'output'>, polynomial: Expression<'output'>) {
  const [a, b] = identityLetters(polynomial.unknowns())
  return identity.subs({ a, b })
}

/** Whether an expression is written with a leading minus sign, as `-3` or `-2x`: a figure draws its opposite. */
async function writtenNegative(e: Expression<'output'>) {
  return (await e.simplify().latex()).trimStart().startsWith('-')
}

/**
 * The figure that shows where the identity comes from, squares and rectangles whose sides are `a` and `b`:
 * in letters, or with the student's `a` and `b` when given, as lengths, so without their signs.
 * A perfect square whose `a` and `b` have opposite signs, as `x` and `-3`, is drawn as `(a - b)^2`.
 * Only the difference of squares and the perfect square have one: none for another identity.
 */
export async function findIdentityFigure(
  identity: Expression<'output'>,
  polynomial: Expression<'output'>,
  values?: { a: Expression<'output'>; b: Expression<'output'> },
): Promise<{ kind: IdentityKind; a: Expression<'output'>; b: Expression<'output'> } | null> {
  const [difference, square] = await Promise.all([
    identity.isEqual('a^2 - b^2'),
    identity.isEqual('(a + b)^2'),
  ])
  if (!difference && !square) return null
  if (!values) {
    const [a, b] = identityLetters(polynomial.unknowns())
    return { kind: difference ? 'difference' : 'sum-square', a: parse(a), b: parse(b) }
  }
  const [aNegative, bNegative] = await Promise.all([
    writtenNegative(values.a),
    writtenNegative(values.b),
  ])
  const length = (e: Expression<'output'>, negative: boolean) =>
    negative ? e.multiply(-1).simplify() : e
  return {
    kind: difference ? 'difference' : aNegative !== bNegative ? 'difference-square' : 'sum-square',
    a: length(values.a, aNegative),
    b: length(values.b, bNegative),
  }
}

/**
 * What is wrong with the student's `a` and `b`, by comparing them with a pair that works. Its `wrong` is
 * `'a'` or `'b'` when the square of one isn't the polynomial's, as `b = 9` for `x^2 - 9`, which gives `b^2 = 81`;
 * `'swapped'` when the two are swapped, in an identity where order matters, as `a = 3`, `b = x` for `x^2 - 9`;
 * `'sign'` when both squares are right but `2ab` has the wrong sign, as `a = x`, `b = 3` for `x^2 - 6x + 9`.
 * It also gives what the student's values give (`got`) and what they should give (`wanted`).
 * None when nothing that precise can be said.
 */
export async function diagnoseIdentity(
  identity: Expression<'output'>,
  polynomial: Expression<'output'>,
  a: Expression<'output'>,
  b: Expression<'output'>,
) {
  const expected = await polynomial.match(identity)
  if (!expected?.a || !expected.b) {
    console.error(
      `RemarkableIdentity: ${polynomial.toString()} has no a and b for ${identity.toString()}`,
    )
    return null
  }
  const square = (e: Expression<'output'>) => e.multiply(e).expand()
  const [aRight, bRight, aSwapped, bSwapped, symmetric] = await Promise.all([
    square(a).isEqual(square(expected.a)),
    square(b).isEqual(square(expected.b)),
    square(a).isEqual(square(expected.b)),
    square(b).isEqual(square(expected.a)),
    identity.subs({ a: 'b', b: 'a' }).isEqual(identity),
  ])
  // In a symmetric identity, such as a perfect square, a and b may be given in either order.
  if ((aRight && bRight) || (symmetric && aSwapped && bSwapped)) {
    const middle = (x: Expression<'output'>, y: Expression<'output'>) =>
      parse('2ab').subs({ a: x, b: y }).expand()
    return { wrong: 'sign', got: middle(a, b), wanted: middle(expected.a, expected.b) } as const
  }
  if (aRight) return { wrong: 'b', got: square(b), wanted: square(expected.b) } as const
  if (bRight) return { wrong: 'a', got: square(a), wanted: square(expected.a) } as const
  if (aSwapped && bSwapped)
    return { wrong: 'swapped', got: undefined, wanted: square(expected.a) } as const
  return null
}

/** Draws the figure `findIdentityFigure` finds, and nothing when there is none. */
export const DrawIdentity = (props: {
  figure: { kind: IdentityKind; a: Expression<'output'>; b: Expression<'output'> } | null
}) => (
  <Show when={props.figure}>
    {(figure) => <IdentityFigure kind={figure().kind} a={figure().a} b={figure().b} />}
  </Show>
)
// end of helpers
import { expr as parse, tex, type Expression } from '@learning/core'
import { Show } from 'solid-js'
import { IdentityFigure, type IdentityKind } from './IdentityFigure'
/**
 * Asks for `a` and `b` such that a polynomial is a remarkable identity, written in `a` and `b`.
 * Any `a` and `b` that give the polynomial are right: for `x^2 - 6x + 9` as `a^2 + 2ab + b^2`, `x` and `-3`.
 * When the polynomial has a symbol `a` or `b`, other letters stand for them (`identityLetters`).
 * After a wrong answer, the identity is computed with the student's `a` and `b`, step by step (`steps`),
 * then what is wrong with them is said (`diagnoseIdentity`): which square isn't the polynomial's,
 * the two swapped, or the sign of `2ab`;
 * and a figure shows where it comes from, in letters;
 * after a correct one, the figure is drawn with the student's `a` and `b`.
 * `Factor` uses it in its remediation.
 *
 * @example
 * <RemarkableIdentity id="identite" expr="x^2 - 9" identity="a^2 - b^2" />
 */
export const RemarkableIdentity = $createStep({
schema: { data: RemarkableIdentityData, inputs: { attemptA: 'expr', attemptB: 'expr' } },
name: "math/algebra/RemarkableIdentity",
skill: "algebra/remarkable-identities",
compute: (v) => v.asked('letters', (scope) => {
const letters = identityLetters(scope.expr.unknowns())
return letters
}).asked('inLetters', (scope) => {
const inLetters = identityFor(scope.identity, scope.expr)
return inLetters
}).asked('figure', (scope) => {
const figure = findIdentityFigure(scope.identity, scope.expr)
return figure
}).answered('figureOfAnswer', (scope) => {
const figureOfAnswer = findIdentityFigure(scope.identity, scope.expr, { a: scope.attemptA, b: scope.attemptB })
return figureOfAnswer
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Trouve {$tex`${scope.letters[0]}`} et {$tex`${scope.letters[1]}`} tels que {$tex`${scope.expr} = ${scope.inLetters}`}.</p>
<$Attempt>{$tex`${scope.letters[0]} =`} {scope.fields.attemptA}, {$tex`${scope.letters[1]} =`} {scope.fields.attemptB}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('wrong', (scope) => {
const wrong = diagnoseIdentity(scope.identity, scope.expr, scope.attemptA, scope.attemptB)
return wrong
}),
explain: [
{ name: 'computed', say: (scope) => <>
        <p>Avec ces valeurs, on obtient</p>
        {(tex.steps([scope.inLetters, ...scope.identity.subs({ a: scope.attemptA, b: scope.attemptB }).expand().steps()]))}
        <p>et non {$tex`${scope.expr}`}.</p></>, examples: [{ expr: 'x^2 - 9', identity: 'a^2 - b^2', attemptA: 'x', attemptB: '9', }, ] }, 
{ name: 'b-wrong', when: (scope) => (scope.wrong?.wrong === 'b'), say: (scope) => <>Ton {$tex`${scope.letters[0]}`} convient, mais {$tex`${scope.letters[1]}^2 = ${scope.wrong?.got}`}, et il faut {$tex`${scope.letters[1]}^2 = ${scope.wrong?.wanted}`}.</>, examples: [{ expr: 'x^2 - 9', identity: 'a^2 - b^2', attemptA: 'x', attemptB: '9', }, ] }, 
{ name: 'a-wrong', when: (scope) => (scope.wrong?.wrong === 'a'), say: (scope) => <>Ton {$tex`${scope.letters[1]}`} convient, mais {$tex`${scope.letters[0]}^2 = ${scope.wrong?.got}`}, et il faut {$tex`${scope.letters[0]}^2 = ${scope.wrong?.wanted}`}.</>, examples: [{ expr: '4x^2 - 9', identity: 'a^2 - b^2', attemptA: 'x', attemptB: '3' }, ] }, 
{ name: 'swapped', when: (scope) => (scope.wrong?.wrong === 'swapped'), say: (scope) => <>Tes {$tex`${scope.letters[0]}`} et {$tex`${scope.letters[1]}`} sont échangés{'\u00a0'}: {$tex`${scope.letters[0]}^2`} doit valoir {$tex`${scope.wrong?.wanted}`}.</>, examples: [{ expr: '4x^2 - 9', identity: 'a^2 - b^2', attemptA: '3', attemptB: '2x' }, ] }, 
{ name: 'sign', when: (scope) => (scope.wrong?.wrong === 'sign'), say: (scope) => <>{$tex`${scope.letters[0]}^2`} et {$tex`${scope.letters[1]}^2`} conviennent, mais {$tex`2${scope.letters[0]}${scope.letters[1]} = ${scope.wrong?.got}`}, et il faut {$tex`${scope.wrong?.wanted}`}{'\u00a0'}: change le signe de {$tex`${scope.letters[0]}`} ou de {$tex`${scope.letters[1]}`}.</>, examples: [{ expr: 'x^2 - 6x + 9', identity: 'a^2 + 2ab + b^2', attemptA: 'x', attemptB: '3' }, ] }, 
{ name: 'origin', when: (scope) => (scope.figure !== null), say: (scope) => <>D'où vient cette identité{'\u00a0'}: <DrawIdentity figure={scope.figure} /></>, examples: [{ expr: 'x^2 - 9', identity: 'a^2 - b^2', attemptA: 'x', attemptB: '9', }, ] }, 
],
correct: { when: (scope) => (scope.figureOfAnswer !== null), say: (scope) => <>D'où vient cette identité{'\u00a0'}: <DrawIdentity figure={scope.figureOfAnswer} /></>, },
}),
migrations: [({ data, state: { a, b, ...state } }) => ({ data, state: { ...state, attemptA: a, attemptB: b } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('identityLetters')
$checkModuleName<typeof scope>()('identityFor')
$checkModuleName<typeof scope>()('findIdentityFigure')
$checkModuleName<typeof scope>()('diagnoseIdentity')
$checkModuleName<typeof scope>()('tex')
return (scope.identity.subs({ a: scope.attemptA, b: scope.attemptB }).isEqual(scope.expr)
)
},
})
