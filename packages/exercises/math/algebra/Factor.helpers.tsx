import { expr as parse, schemas, tex, type Expression } from '@learning/core'
import type { SkillId } from '@learning/skills'
import * as v from 'valibot'
import { identityLetters } from './RemarkableIdentity'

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
export async function findTechnique(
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
export function findReducibleFactor(
  attempt: Expression<'output'>,
  polynomial: Expression<'output'>,
) {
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
// `parse`, since `expr` is the polynomial in the step.
export const differenceOfSquares = { form: parse('a^2 - b^2'), factored: parse('(a - b)(a + b)') }

export const perfectSquare = { form: parse('a^2 + 2ab + b^2'), factored: parse('(a + b)^2') }

export const UseFactorAndQuotient = (props: { expr: Expression<'output'> }) => (
  <>
    Tu as un facteur et le quotient{'\u00a0'}: utilise-les pour factoriser {tex`${props.expr}`}.
  </>
)

export const UseIdentity = (props: { expr: Expression<'output'> }) => {
  const letters = () => identityLetters(props.expr.unknowns())
  return (
    <>
      Avec ces {tex`${letters()[0]}`} et {tex`${letters()[1]}`}, utilise l'identité pour factoriser{' '}
      {tex`${props.expr}`}.
    </>
  )
}
