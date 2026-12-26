import { Attempt } from '@learning/components'
import { createStep, expr, feedback, schemas, tex, type Expression } from '@learning/core'
import type { SkillId } from '@learning/skills'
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

/** The remarkable identities a guide names, as written then factored. */
const differenceOfSquares = { form: expr('a^2 - b^2'), factored: expr('(a - b)(a + b)') }
const perfectSquare = { form: expr('a^2 + 2ab + b^2'), factored: expr('(a + b)^2') }

const UseFactorAndQuotient = (props: { expr: Expression<'output'> }) => (
  <>
    Tu as un facteur et le quotient{'\u00a0'}: utilise-les pour factoriser {tex`${props.expr}`}.
  </>
)

const UseIdentity = (props: { expr: Expression<'output'> }) => {
  const letters = () => identityLetters(props.expr.unknowns())
  return (
    <>
      Avec ces {tex`${letters()[0]}`} et {tex`${letters()[1]}`}, utilise l'identité pour factoriser{' '}
      {tex`${props.expr}`}.
    </>
  )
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
  compute: (v) =>
    v
      .answered('equal', ({ expr, attempt }) => attempt.isEqual(expr))
      .answered('factored', ({ attempt }) => attempt.isFactored()),
  options: {
    video: 'https://youtube.com/embed/32u4Pr0-XDk',
  },
  prompt: (ctx) => (
    <>
      <p>
        Factorise <strong>complètement</strong> l'expression suivante{' '}:
      </p>
      <Attempt>
        {tex`${ctx.data.expr} =`} {ctx.fields.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.equal && ctx.computed.factored,
  feedback: feedback({
    compute: (v) =>
      v
        .answered('reducible', ({ attempt, expr, equal }) =>
          equal ? reducibleFactor(attempt, expr) : null,
        )
        .answered('technique', ({ expr, variable }) => techniqueFor(expr, variable)),
    correctExamples: [
      { expr: 'x^2 - 5x + 6', attempt: '(3 - x)(2 - x)' },
      { expr: '2x^2 + 4x + 2', attempt: '2(x + 1)^2' },
    ],
    explain: [
      {
        name: 'not-equal',
        when: ({ equal }) => !equal,
        say: (props) => (
          <>
            <p>
              Ta réponse n'est pas égale à {tex`${props.expr}`}
              {'\u00a0'}: en la développant, on obtient
            </p>
            {tex.steps(props.attempt.expand().steps())}
          </>
        ),
        examples: [{ expr: 'x^2 - 1', attempt: '(x - 1)^2' }],
      },
    ],
    guides: [
      {
        name: 'reducible-factor',
        steps: (g) =>
          g
            .on('reducible')
            .say(({ expr, reducible }) => (
              <>
                Ta réponse est bien égale à {tex`${expr}`}, mais le facteur {tex`${reducible}`} peut
                encore être factorisé. Factorise-le d'abord.
              </>
            ))
            .again(({ reducible, variable }) => ({ expr: reducible, variable })),
        examples: [{ expr: 'x^3 - x', attempt: 'x(x^2 - 1)' }],
      },
      {
        name: 'common-factor',
        when: ({ technique }) => technique === 'algebra/factoring/common-factor',
        steps: (g) =>
          g
            .say(({ expr }) => (
              <>
                Les termes de {tex`${expr}`} ont un facteur commun{'\u00a0'}: le mettre en évidence
                est la première étape.
              </>
            ))
            .ask(CommonFactor, ({ expr }) => ({ expr }), 'common')
            .ask(Quotient, ({ expr, common }) => ({ expr, factor: common.factor }))
            .say(({ expr }) => <UseFactorAndQuotient expr={expr} />),
        examples: [{ expr: '2x^2 + 4x', attempt: '2x(x + 4)' }],
      },
      {
        name: 'difference-of-squares',
        when: ({ technique }) => technique === 'algebra/factoring/difference-of-squares',
        steps: (g) =>
          g
            .say(({ expr }) => (
              <>
                {tex`${expr}`} est une différence de deux carrés, et{' '}
                {tex`${identityFor(differenceOfSquares.form, expr)} = ${identityFor(differenceOfSquares.factored, expr)}`}
                .
              </>
            ))
            .ask(RemarkableIdentity, ({ expr }) => ({ expr, identity: 'a^2 - b^2' }))
            .say(({ expr }) => <UseIdentity expr={expr} />),
        examples: [{ expr: 'x^2 - 9', attempt: '(x - 3)^2' }],
      },
      {
        name: 'perfect-square',
        when: ({ technique }) => technique === 'algebra/factoring/perfect-square',
        steps: (g) =>
          g
            .say(({ expr }) => (
              <>
                {tex`${expr}`} est un carré parfait, et{' '}
                {tex`${identityFor(perfectSquare.form, expr)} = ${identityFor(perfectSquare.factored, expr)}`}
                .
              </>
            ))
            .ask(RemarkableIdentity, ({ expr }) => ({ expr, identity: 'a^2 + 2ab + b^2' }))
            .say(({ expr }) => <UseIdentity expr={expr} />),
        examples: [{ expr: 'x^2 + 6x + 9', attempt: '(x + 3)(x - 3)' }],
      },
      {
        name: 'from-roots',
        when: ({ technique }) => technique === 'algebra/factoring/from-roots',
        steps: (g) =>
          g
            .on('variable')
            .say(({ expr }) => (
              <>
                Il y a un lien fort entre la factorisation de {tex`${expr}`} et ses racines
                {'\u00a0'}: cherchons-en une.
              </>
            ))
            .ask(Root, ({ expr, variable }) => ({ expr, variable }), 'root')
            .say(({ expr, root }) => (
              <>
                {tex`${root.root}`} annule bien {tex`${expr}`}
                {'\u00a0'}: cette racine donne un premier facteur.
              </>
            ))
            .ask(FactorFromRoot, ({ root, variable }) => ({ root: root.root, variable }), 'linear')
            .say(({ expr, linear }) => (
              <>
                Il reste l'autre facteur{'\u00a0'}: celui qui, multiplié par{' '}
                {tex`${linear.factor.asFactor()}`}, redonne {tex`${expr}`}.
              </>
            ))
            .ask(Quotient, ({ expr, linear }) => ({ expr, factor: linear.factor }))
            .say(({ expr }) => <UseFactorAndQuotient expr={expr} />),
        examples: [{ expr: 'x^2 - 5x + 6', attempt: '(x + 2)(x + 3)' }],
      },
    ],
  }),
  name: 'math/algebra/Factor',
})
