import { Attempt, Coach } from '@learning/components'
import { createStep, expr, schemas, tex, type Expression } from '@learning/core'
import type { SkillId } from '@learning/skills'
import { allKeyed } from 'es-toolkit'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { CommonFactor } from './CommonFactor'
import { FactorFromRoot } from './FactorFromRoot'
import { Quotient } from './Quotient'
import { identityFor, identityLetters, RemarkableIdentity } from './RemarkableIdentity'
import { Root } from './Root'

/**
 * The data of `Factor`, its variable filled in once:
 * the one given, or else the polynomial's only unknown, left out when it has several or none.
 */
export const FactorData = v.pipe(
  v.object({
    /** The polynomial to factor, in LaTeX, such as `'x^2 - 5x + 6'`. */
    expr: schemas.expr,
    /**
     * The variable in which to look for roots after a wrong answer, such as `'x'` in `x^2 - (a + 1)x + a`:
     * by default its only unknown.
     */
    variable: v.optional(v.string()),
  }),
  v.transform((value) => ({ ...value, variable: value.expr.variable(value.variable) })),
)

/**
 * The technique a polynomial calls for:
 * taking out a common factor comes first, then the remarkable identities, otherwise its roots,
 * which need a variable; without one, factoring in general.
 */
export async function techniqueFor(
  polynomial: Expression<'output'>,
  variable: string | undefined,
): Promise<SkillId> {
  const [terms, gcd, difference, square] = await Promise.all([
    polynomial.terms(),
    polynomial.termsGcd(),
    polynomial.match('a^2 - b^2'),
    polynomial.match('a^2 + 2ab + b^2'),
  ])
  if (terms.length > 1 && !(await gcd.isEqual(1))) return 'algebra/factoring/common-factor'
  if (difference) return 'algebra/factoring/difference-of-squares'
  if (square) return 'algebra/factoring/perfect-square'
  return variable ? 'algebra/factoring/from-roots' : 'algebra/factoring'
}

/**
 * The first factor of an answer, other than the polynomial itself, that can still be factored.
 * Constant factors don't count: `isFactored` already accepts an integer in front.
 * Every question is asked at once, before any `await`:
 * in a memo, the answer and the polynomial are only tracked when read before it.
 */
function reducibleFactor(attempt: Expression<'output'>, polynomial: Expression<'output'>) {
  const candidates = attempt
    .factors()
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
 *   `a` and `b` of the remarkable identity it is (`match`),
 *   or a root in its variable, its factor, then the quotient.
 *
 * The polynomial may have other symbols than its variable, such as parameters:
 * the variable is `variable`, or else its only unknown;
 * without one, there is no root to ask for, and the question is only asked again.
 * A video on factoring is offered under it, until it is answered.
 * Its skill is the technique the polynomial calls for (`techniqueFor`).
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
  skill: ({ expr, variable }) => techniqueFor(expr, variable),
  schema: {
    data: FactorData,
    inputs: { attempt: 'polynomial' },
  },
  compute: {
    answered: ({ data, inputs }) =>
      allKeyed({ equal: inputs.attempt.isEqual(data.expr), factored: inputs.attempt.isFactored() }),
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
        {tex`${ctx.data.expr} =`} <ctx.fields.attempt />
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.equal && ctx.computed.factored,
  feedback: (ctx) => {
    const equal = () => ctx.computed.equal
    const reducible = createMemo(
      () =>
        ctx.correct || !ctx.computed.equal
          ? null
          : reducibleFactor(ctx.inputs.attempt, ctx.data.expr),
      { name: 'factor-reducible' },
    )
    const letters = () => identityLetters(ctx.data.expr.unknowns())
    const technique = createMemo(() => techniqueFor(ctx.data.expr, ctx.data.variable), {
      name: 'factor-technique',
    })
    return (
      <Show when={!ctx.correct}>
        <Show when={!equal()}>
          <Coach>
            <p>
              Ta réponse n'est pas égale à {tex`${ctx.data.expr}`}
              {'\u00a0'}: en la développant, on obtient
            </p>
            {tex.steps(ctx.inputs.attempt.expand().steps())}
          </Coach>
        </Show>
        <Switch fallback={<ctx.Self />}>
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
          <Match when={technique() === 'algebra/factoring/common-factor'}>
            <Coach>
              Les termes de {tex`${ctx.data.expr}`} ont un facteur commun{'\u00a0'}: le mettre en
              évidence est la première étape.
            </Coach>
            <CommonFactor expr={ctx.data.expr}>
              {(common) => (
                <Quotient expr={ctx.data.expr} factor={common.inputs.factor}>
                  <Coach>
                    Tu as un facteur et le quotient{'\u00a0'}: utilise-les pour factoriser{' '}
                    {tex`${ctx.data.expr}`}.
                  </Coach>
                  <ctx.Self />
                </Quotient>
              )}
            </CommonFactor>
          </Match>
          <Match when={technique() === 'algebra/factoring/difference-of-squares'}>
            <Coach>
              {tex`${ctx.data.expr}`} est une différence de deux carrés, et{' '}
              {tex`${identityFor(expr('a^2 - b^2'), ctx.data.expr)} = ${identityFor(expr('(a - b)(a + b)'), ctx.data.expr)}`}
              .
            </Coach>
            <RemarkableIdentity expr={ctx.data.expr} identity="a^2 - b^2">
              <Coach>
                Avec ces {tex`${letters()[0]}`} et {tex`${letters()[1]}`}, utilise l'identité pour
                factoriser {tex`${ctx.data.expr}`}.
              </Coach>
              <ctx.Self />
            </RemarkableIdentity>
          </Match>
          <Match when={technique() === 'algebra/factoring/perfect-square'}>
            <Coach>
              {tex`${ctx.data.expr}`} est un carré parfait, et{' '}
              {tex`${identityFor(expr('a^2 + 2ab + b^2'), ctx.data.expr)} = ${identityFor(expr('(a + b)^2'), ctx.data.expr)}`}
              .
            </Coach>
            <RemarkableIdentity expr={ctx.data.expr} identity="a^2 + 2ab + b^2">
              <Coach>
                Avec ces {tex`${letters()[0]}`} et {tex`${letters()[1]}`}, utilise l'identité pour
                factoriser {tex`${ctx.data.expr}`}.
              </Coach>
              <ctx.Self />
            </RemarkableIdentity>
          </Match>
          <Match when={technique() === 'algebra/factoring/from-roots' && ctx.data.variable}>
            {(x) => (
              <>
                <Coach>
                  Il y a un lien fort entre la factorisation de {tex`${ctx.data.expr}`} et ses
                  racines{'\u00a0'}: cherchons-en une.
                </Coach>
                <Root expr={ctx.data.expr} variable={x()}>
                  {(root) => (
                    <>
                      <Coach>
                        {tex`${root.inputs.root}`} annule bien {tex`${ctx.data.expr}`}
                        {'\u00a0'}: cette racine donne un premier facteur.
                      </Coach>
                      <FactorFromRoot root={root.inputs.root} variable={x()}>
                        {(factor) => (
                          <>
                            <Coach>
                              Il reste l'autre facteur{'\u00a0'}: celui qui, multiplié par{' '}
                              {tex`${factor.inputs.factor.asFactor()}`}, redonne{' '}
                              {tex`${ctx.data.expr}`}.
                            </Coach>
                            <Quotient expr={ctx.data.expr} factor={factor.inputs.factor}>
                              <Coach>
                                Tu as un facteur et le quotient{'\u00a0'}: utilise-les pour
                                factoriser {tex`${ctx.data.expr}`}.
                              </Coach>
                              <ctx.Self />
                            </Quotient>
                          </>
                        )}
                      </FactorFromRoot>
                    </>
                  )}
                </Root>
              </>
            )}
          </Match>
        </Switch>
      </Show>
    )
  },
  name: 'math/algebra/Factor',
})
