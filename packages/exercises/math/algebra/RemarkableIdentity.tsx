import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex, type Expression } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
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
 * What is wrong with a student's `a` and `b`, found by comparing them with a pair that works (`match`):
 * one of `a^2` and `b^2` that isn't the polynomial's, the two swapped where order matters,
 * or, both squares right, the sign of `2ab`; `null` when nothing that precise can be said.
 * Every question is asked before the first `await`, so that a memo tracks the answer.
 */
async function diagnosis(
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
      expr('2ab').subs({ a: x, b: y }).expand()
    return { wrong: 'sign', got: middle(a, b), wanted: middle(expected.a, expected.b) } as const
  }
  if (aRight) return { wrong: 'b', got: square(b), wanted: square(expected.b) } as const
  if (bRight) return { wrong: 'a', got: square(a), wanted: square(expected.a) } as const
  if (aSwapped && bSwapped) return { wrong: 'swapped', wanted: square(expected.a) } as const
  return null
}

/**
 * Asks for `a` and `b` such that a polynomial is a remarkable identity, written in `a` and `b`.
 * Any `a` and `b` that give the polynomial are right: for `x^2 - 6x + 9` as `a^2 + 2ab + b^2`, `x` and `-3`.
 * When the polynomial has a symbol `a` or `b`, other letters stand for them (`identityLetters`).
 * After a wrong answer, the identity is computed with the student's `a` and `b`, step by step (`steps`),
 * then what is wrong with them is said (`diagnosis`): which square isn't the polynomial's,
 * the two swapped, or the sign of `2ab`;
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
          {tex`${letters()[0]} =`} <ctx.fields.a />, {tex`${letters()[1]} =`} <ctx.fields.b />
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
    const letters = () => identityLetters(ctx.data.expr.unknowns())
    const wrong = createMemo(
      () =>
        ctx.correct
          ? null
          : diagnosis(ctx.data.identity, ctx.data.expr, ctx.inputs.a, ctx.inputs.b),
      { name: 'identity-diagnosis' },
    )
    return (
      <Switch>
        <Match when={!ctx.correct}>
          <Coach>
            <p>Avec ces valeurs, on obtient</p>
            {tex.steps([
              identityFor(ctx.data.identity, ctx.data.expr),
              ...ctx.data.identity.subs({ a: ctx.inputs.a, b: ctx.inputs.b }).expand().steps(),
            ])}
            <p>et non {tex`${ctx.data.expr}`}.</p>
            <Switch>
              <Match when={wrong()?.wrong === 'b' && wrong()}>
                {(w) => (
                  <p>
                    Ton {tex`${letters()[0]}`} convient, mais {tex`${letters()[1]}^2 = ${w().got}`},
                    et il faut {tex`${letters()[1]}^2 = ${w().wanted}`}.
                  </p>
                )}
              </Match>
              <Match when={wrong()?.wrong === 'a' && wrong()}>
                {(w) => (
                  <p>
                    Ton {tex`${letters()[1]}`} convient, mais {tex`${letters()[0]}^2 = ${w().got}`},
                    et il faut {tex`${letters()[0]}^2 = ${w().wanted}`}.
                  </p>
                )}
              </Match>
              <Match when={wrong()?.wrong === 'swapped' && wrong()}>
                {(w) => (
                  <p>
                    Tes {tex`${letters()[0]}`} et {tex`${letters()[1]}`} sont échangés{'\u00a0'}:{' '}
                    {tex`${letters()[0]}^2`} doit valoir {tex`${w().wanted}`}.
                  </p>
                )}
              </Match>
              <Match when={wrong()?.wrong === 'sign' && wrong()}>
                {(w) => (
                  <p>
                    {tex`${letters()[0]}^2`} et {tex`${letters()[1]}^2`} conviennent, mais{' '}
                    {tex`2${letters()[0]}${letters()[1]} = ${w().got}`}, et il faut{' '}
                    {tex`${w().wanted}`}
                    {'\u00a0'}: change le signe de {tex`${letters()[0]}`} ou de{' '}
                    {tex`${letters()[1]}`}.
                  </p>
                )}
              </Match>
            </Switch>
            <Show when={figure()}>
              {(f) => (
                <>
                  <p>D'où vient cette identité{'\u00a0'}:</p>
                  <IdentityFigure kind={f().kind} a={f().a} b={f().b} />
                </>
              )}
            </Show>
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={figure()}>
          {(f) => (
            <Coach>
              <p>D'où vient cette identité{'\u00a0'}:</p>
              <IdentityFigure kind={f().kind} a={f().a} b={f().b} />
            </Coach>
          )}
        </Match>
      </Switch>
    )
  },
  name: 'math/algebra/RemarkableIdentity',
})
