import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex, type Expression } from '@learning/core'
import type { SkillId } from '@learning/skills'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { CommonFactor } from './CommonFactor'
import { FactorFromRoot } from './FactorFromRoot'
import { Quotient } from './Quotient'
import { identityFor, RemarkableIdentity } from './RemarkableIdentity'
import { Root } from './Root'

/** What the CAS tells of a polynomial, to choose how to factor it. */
export type FactoringFacts = {
  /** Whether its terms, two at least, have a common factor other than 1. */
  commonFactor: boolean
  /** Whether it is the difference of the squares of two polynomials. */
  differenceOfSquares: boolean
  /** Whether it is the square of a polynomial. */
  perfectSquare: boolean
  /** The variable in which to look for roots, if one stands out. */
  variable: string | undefined
}

/**
 * The technique a polynomial calls for:
 * taking out a common factor comes first, then the remarkable identities, otherwise its roots,
 * which need a variable; without one, factoring in general.
 *
 * @example
 * factoringSkill({ commonFactor: false, differenceOfSquares: true, perfectSquare: false, variable: 'x' })
 * // 'algebra/factoring/difference-of-squares', for x^2 - 9
 */
export function factoringSkill(facts: FactoringFacts): SkillId {
  if (facts.commonFactor) return 'algebra/factoring/common-factor'
  if (facts.differenceOfSquares) return 'algebra/factoring/difference-of-squares'
  if (facts.perfectSquare) return 'algebra/factoring/perfect-square'
  return facts.variable ? 'algebra/factoring/from-roots' : 'algebra/factoring'
}

/**
 * The variable of highest degree, from the unknowns of a polynomial and its degree in each:
 * `x` for `x^2 - (a + 1)x + a`; none when several share the highest degree, as in `xy + 1`.
 *
 * @example
 * variableOfHighestDegree(['a', 'x'], [1, 2]) // 'x'
 */
export function variableOfHighestDegree(unknowns: readonly string[], degrees: readonly number[]) {
  const highest = Math.max(...degrees)
  const candidates = unknowns.filter((_, i) => degrees[i] === highest)
  return candidates.length === 1 ? candidates[0] : undefined
}

async function termsOf(e: Expression<'output'>) {
  const expanded = await e.expand().apply()
  try {
    const head = expanded.func()
    const args = expanded.args().map((arg) => expr(arg as Parameters<typeof expr>[0] & object))
    if (head === 'Add') return args
    if (head === 'Subtract') return [args[0]!, args[1]!.multiply(-1)]
  } catch {
    // A number or a symbol is a single term.
  }
  return [expanded]
}

async function isDifferenceOfSquares(terms: Expression<'output'>[]) {
  if (terms.length !== 2) return false
  const [s, t] = terms as [Expression<'output'>, Expression<'output'>]
  const [sRoot, minusTRoot, minusSRoot, tRoot] = await Promise.all([
    s.squareRoot(),
    t.multiply(-1).squareRoot(),
    s.multiply(-1).squareRoot(),
    t.squareRoot(),
  ])
  return (sRoot !== null && minusTRoot !== null) || (minusSRoot !== null && tRoot !== null)
}

/**
 * What the CAS tells of a polynomial, in all its symbols (`FactoringFacts`).
 * The variable is the one given, its only unknown, or else the one of highest degree.
 */
export async function factoringFacts(
  polynomial: Expression<'output'>,
  variable?: string,
): Promise<FactoringFacts> {
  const unknowns = polynomial.unknowns()
  const [terms, gcd, root, degrees] = await Promise.all([
    termsOf(polynomial),
    polynomial.termsGcd(),
    polynomial.squareRoot(),
    variable || unknowns.length < 2 ? [] : Promise.all(unknowns.map((u) => polynomial.degree(u))),
  ])
  if (terms.length < 2) {
    return { commonFactor: false, differenceOfSquares: false, perfectSquare: false, variable }
  }
  const [isOne, differenceOfSquares] = await Promise.all([
    gcd.isEqual(1),
    isDifferenceOfSquares(terms),
  ])
  return {
    commonFactor: !isOne,
    differenceOfSquares,
    perfectSquare: root !== null,
    variable:
      variable ?? (unknowns.length < 2 ? unknowns[0] : variableOfHighestDegree(unknowns, degrees)),
  }
}

type Json = number | string | readonly [string, ...Json[]]

/**
 * The factors of a product as the student wrote it, in MathJSON, parentheses, signs and exponents left out:
 * an expression that isn't a product is its own only factor.
 *
 * @example
 * factorsOf(['InvisibleOperator', 2, ['Delimiter', ['Subtract', ['Power', 'x', 2], 4]]])
 * // [2, ['Subtract', ['Power', 'x', 2], 4]], for 2(x^2 - 4)
 */
export function factorsOf(json: Json): Json[] {
  if (typeof json !== 'object') return [json]
  const [head, ...args] = json
  if (head === 'Multiply' || head === 'InvisibleOperator') return args.flatMap(factorsOf)
  if (head === 'Delimiter' || head === 'Negate' || head === 'Power') return factorsOf(args[0]!)
  return [json]
}

function jsonOf(e: Expression<'output'>): Json {
  try {
    return [e.func(), ...e.args()] as unknown as Json
  } catch {
    // A number or a symbol has no head: it is a single factor anyway.
    return 0
  }
}

/**
 * The first factor of an answer, other than the polynomial itself, that can still be factored.
 * Constant factors don't count: `isFactored` already accepts an integer in front.
 * Every question is asked at once, before any `await`:
 * in a memo, the answer and the polynomial are only tracked when read before it.
 */
function reducibleFactor(attempt: Expression<'output'>, polynomial: Expression<'output'>) {
  const candidates = factorsOf(jsonOf(attempt))
    .map((json) => expr(json as Parameters<typeof expr>[0] & object))
    .filter((factor) => factor.hasSymbol())
    .map((factor) => ({ factor, factored: factor.isFactored(), whole: factor.isEqual(polynomial) }))
  return (async () => {
    for (const { factor, factored, whole } of candidates) {
      if (!(await factored) && !(await whole)) return factor
    }
    return null
  })()
}

/**
 * Asks to factor a polynomial completely.
 * The answer must equal the polynomial and be factored, however it is written:
 * `(x - 2)(x - 3)` and `(3 - x)(2 - x)` are both right.
 * After a wrong answer, the student is guided according to the error and to the polynomial:
 *
 * - an answer that doesn't equal the polynomial is expanded, to show it;
 * - an answer with a factor that can still be factored, such as `2(x^2 - 4)`,
 *   leads to factoring that factor, with the same help, then the polynomial again;
 * - otherwise, the technique the polynomial calls for, as the CAS finds it (`factoringFacts`):
 *   its greatest common factor then the quotient,
 *   `a` and `b` of the remarkable identity it is,
 *   or a root in its variable, its factor, then the quotient.
 *
 * The polynomial may have other symbols than its variable, such as parameters:
 * the variable is `variable`, or its only unknown, or else the one of highest degree;
 * without one, the question is only asked again.
 * A video on factoring is shown beside it.
 * Its skill is the technique the polynomial calls for, as `factoringSkill` finds it.
 *
 * @example
 * <Factor id="factorisation" expr="x^2 - 5x + 6" />
 * // In a series:
 * <Sequence id="factorisations">
 *   <Factor expr="x^2 - 9" />
 *   <Factor expr="2x^2 + 4x + 2" />
 * </Sequence>
 * // With a parameter:
 * <Factor id="parametre" expr="x^2 - (a + 1)x + a" variable="x" />
 */
export const Factor = createStep({
  skill: async ({ expr, variable }) => factoringSkill(await factoringFacts(expr, variable)),
  schema: {
    data: {
      /** The polynomial to factor, in LaTeX, such as `'x^2 - 5x + 6'`. */
      expr: 'expr',
      /**
       * The variable in which to look for roots after a wrong answer, such as `'x'` in `x^2 - (a + 1)x + a`:
       * by default its only unknown, or the one of highest degree.
       */
      variable: v.optional(v.string()),
    },
    inputs: { attempt: 'polynomial' },
  },
  options: {
    video: 'https://youtube.com/embed/32u4Pr0-XDk',
  },
  prompt: (ctx) => (
    <>
      <p>
        Factorise <strong>complètement</strong> l'expression suivante{' '}:
      </p>
      <Attempt>
        {tex`${ctx.data.expr} =`} {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: ({ inputs: { attempt }, data: { expr } }) => [attempt.isEqual(expr), attempt.isFactored()],
  feedback: (ctx) => {
    const equal = createMemo(() => ctx.inputs.attempt.isEqual(ctx.data.expr), {
      name: 'factor-equal',
    })
    const reducible = createMemo(
      async () => {
        if (ctx.correct) return null
        const equal = ctx.inputs.attempt.isEqual(ctx.data.expr)
        const factor = reducibleFactor(ctx.inputs.attempt, ctx.data.expr)
        return (await equal) ? factor : null
      },
      { name: 'factor-reducible' },
    )
    const facts = createMemo(() => factoringFacts(expr(ctx.data.expr), ctx.data.variable), {
      name: 'factor-facts',
    })
    const technique = () => factoringSkill(facts())
    const guided = () => (
      <>
        <Show when={!equal()}>
          <Coach>
            Ta réponse n'est pas égale à {tex`${ctx.data.expr}`}
            {'\u00a0'}: en la développant, on obtient {tex`${ctx.inputs.attempt.expand()}`}.
          </Coach>
        </Show>
        <Switch fallback={<ctx.Self />}>
          <Match when={technique() === 'algebra/factoring/common-factor'}>
            <CommonFactor expr={ctx.data.expr}>
              {(common) => (
                <Quotient expr={ctx.data.expr} factor={common.inputs.factor}>
                  <ctx.Self />
                </Quotient>
              )}
            </CommonFactor>
          </Match>
          <Match when={technique() === 'algebra/factoring/difference-of-squares'}>
            <RemarkableIdentity expr={ctx.data.expr} identity="a^2 - b^2">
              <Coach>
                Or{' '}
                {tex`${identityFor(expr('a^2 - b^2'), ctx.data.expr)} = ${identityFor(expr('(a - b)(a + b)'), ctx.data.expr)}.`}
              </Coach>
              <ctx.Self />
            </RemarkableIdentity>
          </Match>
          <Match when={technique() === 'algebra/factoring/perfect-square'}>
            <RemarkableIdentity expr={ctx.data.expr} identity="a^2 + 2ab + b^2">
              <Coach>
                Or{' '}
                {tex`${identityFor(expr('a^2 + 2ab + b^2'), ctx.data.expr)} = ${identityFor(expr('(a + b)^2'), ctx.data.expr)}.`}
              </Coach>
              <ctx.Self />
            </RemarkableIdentity>
          </Match>
          <Match when={facts().variable}>
            {(variable) => (
              <Root expr={ctx.data.expr} variable={variable()}>
                {(rootCtx) => (
                  <FactorFromRoot root={rootCtx.inputs.root} variable={variable()}>
                    {(factorCtx) => (
                      <Quotient expr={ctx.data.expr} factor={factorCtx.inputs.factor}>
                        <ctx.Self />
                      </Quotient>
                    )}
                  </FactorFromRoot>
                )}
              </Root>
            )}
          </Match>
        </Switch>
      </>
    )
    return (
      <Show when={!ctx.correct}>
        <Switch fallback={guided()}>
          <Match when={reducible()}>
            {(factor) => (
              <>
                <Coach>
                  Ta réponse est bien égale à {tex`${ctx.data.expr}`}, mais le facteur{' '}
                  {tex`${factor()}`} peut encore être factorisé. Factorise-le d'abord.
                </Coach>
                <ctx.Self data={{ expr: factor(), variable: ctx.data.variable }}>
                  <ctx.Self />
                </ctx.Self>
              </>
            )}
          </Match>
        </Switch>
      </Show>
    )
  },
})
