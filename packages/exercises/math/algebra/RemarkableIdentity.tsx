import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex, type Expression } from '@learning/core'
import { createMemo, Show } from 'solid-js'
import { IdentityFigure, type IdentityKind } from './IdentityFigure'

const pairs = [
  ['a', 'b'],
  ['u', 'v'],
  ['p', 'q'],
  ['A', 'B'],
] as const

/**
 * The letters that stand for `a` and `b` of an identity about a polynomial:
 * `a` and `b`, unless the polynomial already uses one of them, as `x^2 - a^2` does.
 *
 * @example
 * identityLetters(['x']) // ['a', 'b']
 * identityLetters(['a', 'x']) // ['u', 'v']
 */
export function identityLetters(unknowns: readonly string[]) {
  return pairs.find((pair) => pair.every((l) => !unknowns.includes(l))) ?? pairs[0]
}

/** The identity, written in `a` and `b`, with the letters a polynomial leaves free. */
export function identityFor(identity: Expression<'output'>, polynomial: Expression<'output'>) {
  const [a, b] = identityLetters(polynomial.unknowns())
  return identity.subs({ a, b })
}

/** Whether an expression is written with a leading minus sign, as `-3` or `-2x`: a figure draws its opposite. */
async function writtenNegative(e: Expression<'output'>) {
  return (await e.simplify().latex()).trimStart().startsWith('-')
}

/**
 * The figure that explains an identity, `null` for one without:
 * in letters, or with a student's `a` and `b`, as lengths, so without their signs.
 * A perfect square whose `a` and `b` have opposite signs is drawn as `(a - b)^2`.
 */
async function figureFor(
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
    return { kind: difference ? 'difference' : 'sum-square', a: expr(a), b: expr(b) }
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
 * Asks for `a` and `b` such that a polynomial is a remarkable identity, written in `a` and `b`.
 * Any `a` and `b` that give the polynomial are right: for `x^2 - 6x + 9` as `a^2 + 2ab + b^2`, `x` and `-3`.
 * When the polynomial has a symbol `a` or `b`, other letters stand for them (`identityLetters`).
 * After a wrong answer, the identity is computed with the student's `a` and `b`,
 * and a figure shows where it comes from, in letters;
 * after a right one, the figure is drawn with the student's `a` and `b`.
 * `Factor` uses it in its remediation.
 *
 * @example
 * <RemarkableIdentity id="identite" expr="x^2 - 9" identity="a^2 - b^2" />
 */
export const RemarkableIdentity = createStep({
  skill: 'algebra/remarkable-identities',
  schema: {
    data: {
      /** The polynomial, in LaTeX. */
      expr: 'expr',
      /** The identity, in `a` and `b`, in LaTeX, such as `'a^2 - b^2'`. */
      identity: 'expr',
    },
    inputs: { a: 'expr', b: 'expr' },
  },
  prompt: (ctx) => {
    const letters = () => identityLetters(ctx.data.expr.unknowns())
    return (
      <>
        <p>
          Trouve {tex`${letters()[0]}`} et {tex`${letters()[1]}`} tels que{' '}
          {tex`${ctx.data.expr} = ${identityFor(ctx.data.identity, ctx.data.expr)}`}.
        </p>
        <Attempt>
          {tex`${letters()[0]} =`} {ctx.inputs.a}, {tex`${letters()[1]} =`} {ctx.inputs.b}
        </Attempt>
      </>
    )
  },
  grade: (ctx) =>
    ctx.data.identity.subs({ a: ctx.inputs.a, b: ctx.inputs.b }).isEqual(ctx.data.expr),
  feedback: (ctx) => {
    const figure = createMemo(
      () => {
        const values = ctx.correct ? { a: ctx.inputs.a, b: ctx.inputs.b } : undefined
        return figureFor(ctx.data.identity, ctx.data.expr, values)
      },
      { name: 'identity-figure-for' },
    )
    const drawing = () => (
      <Show when={figure()}>
        {(f) => (
          <>
            <p>D'où vient cette identité{'\u00a0'}:</p>
            <IdentityFigure kind={f().kind} a={f().a} b={f().b} />
          </>
        )}
      </Show>
    )
    return (
      <Show
        when={!ctx.correct}
        fallback={
          <Show when={figure()}>
            <Coach>{drawing()}</Coach>
          </Show>
        }
      >
        <Coach>
          <p>Avec ces valeurs, on obtient</p>
          {tex.display`${identityFor(ctx.data.identity, ctx.data.expr)} = ${ctx.data.identity.subs({ a: ctx.inputs.a, b: ctx.inputs.b }).expand()}`}
          <p>et non {tex`${ctx.data.expr}`}.</p>
          {drawing()}
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})
