import { type MathJsonExpression } from '@cortex-js/compute-engine'
import { isEqual } from 'es-toolkit'
import type { Context } from '.'
import { node } from '.'
import { hasDecimal, hasDecimalNumber, isSimplified, significantFigures } from '../form'
import { ce } from '../input'
import { isMathJsonFunction } from '../mathjson'
import symapi from '../symapi'

export function buildForm({ json, written }: Context) {
  return {
    /**
     * Whether a number is written with `n` significant figures, as in physics:
     * `0.0450` and `1.20 \\times 10^{3}` have 3, and `1200` has 2,
     * whose final zeros don't count without a decimal point.
     * Only a number written in decimal or scientific notation has significant figures.
     *
     * @example
     * expr('0.0450').hasSignificantFigures(3) // true
     */
    hasSignificantFigures: (n: number) =>
      written !== undefined && significantFigures(written) === n,
    /**
     * Whether a complex number is written as `a + bi`, with `a` and `b` real.
     * A number that Compute Engine knows to be real counts too, such as `2e^{i\\pi}`, which is `-2`.
     *
     * @example
     * expr('3 + 2i').isComplexRectangular() // true
     * expr('2e^{i}').isComplexRectangular() // false
     */
    isComplexRectangular: () => {
      const isReal = (expr: MathJsonExpression) => ce.expr(expr).isReal
      const isImaginary = (expr: MathJsonExpression): boolean => {
        if (expr === 'ImaginaryUnit') return true
        if (
          isMathJsonFunction(expr, 2, ['InvisibleOperator', 'Multiply']) &&
          isReal(expr[1]) &&
          expr[2] === 'ImaginaryUnit'
        )
          return true
        if (isMathJsonFunction(expr, 1, ['Negate'])) return isImaginary(expr[1])
        return false
      }

      if (isReal(json) || isImaginary(json)) return true
      if (
        isMathJsonFunction(json, 2, ['Add', 'Subtract']) &&
        isReal(json[1]) &&
        isImaginary(json[2])
      ) {
        return true
      }

      return false
    },
    /**
     * Whether a complex number is written as `re^{iθ}`, with `r` nonnegative and `θ` real,
     * `i` written first in the exponent.
     *
     * @example
     * expr('2e^{i 2}').isComplexExponential() // true
     * expr('2e^{2i}').isComplexExponential() // false
     * expr('3 + 2i').isComplexExponential() // false
     */
    isComplexExponential: () => {
      function isUnitExponential(json: MathJsonExpression) {
        if (isMathJsonFunction(json, 2, ['Power'])) {
          const [_, base, exponent] = json
          if (
            base === 'ExponentialE' &&
            isMathJsonFunction(exponent, 2, ['Multiply', 'InvisibleOperator']) &&
            (exponent[1] === 'ImaginaryUnit' ||
              (isMathJsonFunction(exponent[1], 1, ['Negate']) &&
                exponent[1][1] === 'ImaginaryUnit')) &&
            ce.expr(exponent[2]).isReal
          )
            return true
        }
        return false
      }
      if (isUnitExponential(json)) return true
      if (isMathJsonFunction(json, 2, ['Multiply', 'InvisibleOperator'])) {
        const [_, a, b] = json
        if (ce.expr(a).isNonNegative && isUnitExponential(b)) return true
      }
      return false
    },
    /**
     * Whether a complex number is written as `r(\\cos θ + i \\sin θ)`,
     * with `r` nonnegative and the same real `θ` twice, as it is written.
     *
     * @example
     * expr('2(\\cos 1 + i \\sin 1)').isComplexPolar() // true
     */
    isComplexPolar: () => {
      function unwrap(json: MathJsonExpression): MathJsonExpression {
        if (isMathJsonFunction(json) && json.length > 1) {
          const [func, ...args] = json
          if (func === 'Delimiter' && args[0] !== undefined) return unwrap(args[0])
          return [func, ...args.map(unwrap)] as MathJsonExpression
        }
        return json
      }

      function isUnitPolar(json: MathJsonExpression) {
        if (isMathJsonFunction(json, 2, ['Add', 'Subtract'])) {
          const [_, a, b] = json
          if (
            isMathJsonFunction(a, 1, ['Cos']) &&
            ce.expr(a[1]).isReal &&
            isMathJsonFunction(b, 2, ['InvisibleOperator', 'Multiply']) &&
            b[1] === 'ImaginaryUnit' &&
            isMathJsonFunction(b[2], 1, ['Sin']) &&
            ce.expr(b[2][1]).isReal
          ) {
            return isEqual(a[1], b[2][1])
          }
        }
        return false
      }

      const _json = unwrap(json)
      if (isUnitPolar(_json)) return true
      if (isMathJsonFunction(_json, 2, ['Multiply', 'InvisibleOperator'])) {
        const [_, a, b] = _json
        if (ce.expr(a).isNonNegative && isUnitPolar(b)) return true
      }
      return false
    },
    /**
     * Whether the expression is an equation, `… = …`:
     * ask it before `lhs` and `rhs`, which throw otherwise.
     *
     * @example
     * expr('a^2 + b^2 = c^2').isEquation() // true
     * expr('a^2 + b^2').isEquation() // false
     */
    isEquation: () => isMathJsonFunction(json, 2, ['Equal']),
    /**
     * Whether the expression is exact, written without a decimal number:
     * for "donnez la valeur exacte".
     * A repeating decimal, such as `0.\\overline{3}`, is exact.
     *
     * @example
     * expr('\\frac{\\sqrt{2}}{2}').isExact() // true
     * expr('0.707').isExact() // false
     */
    isExact: () => (written !== undefined ? !hasDecimal(written) : !hasDecimalNumber(json)),
    /**
     * Whether the expression is written in expanded form:
     * a sum of terms none of which expands further.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x^2 + 2x + 1').isExpanded() // true
     * await expr('(x + 1)^2').isExpanded() // false
     */
    isExpanded: () => symapi.expr.isExpanded({ expr: json }),
    /**
     * Whether the numbers of the expression are written in their simplest form:
     * fractions in lowest terms, with a positive denominator other than 1,
     * no fraction within a fraction, no root in a denominator,
     * and no square (or cube…) left to take out of a root of an integer.
     * It looks at numbers only: combine it with `isEqual`,
     * and with `isFactored` for algebraic fractions.
     *
     * @example
     * expr('\\frac{3}{4}').isSimplified() // true
     * expr('\\frac{6}{8}').isSimplified() // false
     * expr('\\sqrt{8}').isSimplified() // false: 2\\sqrt{2}
     * expr('\\frac{1}{\\sqrt{2}}').isSimplified() // false: \\frac{\\sqrt{2}}{2}
     */
    isSimplified: () => isSimplified(json),
    /**
     * Whether an equation is solved for the variable given:
     * written `x = …`, or `… = x`, with no `x` on the other side.
     * Combine it with `isEquivalent` to grade the solution.
     * The variable is the question's: one read from the answer would accept `y = 3`.
     *
     * @example
     * expr('x = 3').isSolvedFor('x') // true
     * expr('2x = 6').isSolvedFor('x') // false
     * // The correction of "résolvez":
     * grade: (ctx) => [ctx.inputs.attempt.isSolvedFor('x'), ctx.inputs.attempt.isEquivalent(ctx.data.equation)]
     */
    isSolvedFor: (x: string) => {
      if (!isMathJsonFunction(json, 2, ['Equal'])) return false
      const [, a, b] = json
      const free = (side: MathJsonExpression) => node(side).count(x) === 0
      return (a === x && free(b)) || (b === x && free(a))
    },
    /**
     * Whether the expression is written in factored form:
     * a product of factors none of which factors further, a numeric factor aside.
     * Combined with `isEqual`, it checks that an answer is the factored polynomial.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('(x - 2)(x - 3)').isFactored() // true
     * await expr('x^2 - 5x + 6').isFactored() // false
     * // The correction of Factor:
     * grade: (ctx) => [ctx.inputs.attempt.isEqual(ctx.data.expr), ctx.inputs.attempt.isFactored()]
     */
    isFactored: () => symapi.expr.isFactored({ expr: json }),
    /**
     * Whether a rational function is written as a sum of partial fractions.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('\\frac{1}{x - 1} + \\frac{2}{x + 1}').isPartialFractionDecomposition() // true
     */
    isPartialFractionDecomposition: () =>
      symapi.expr.isPartialFractionDecomposition({ expr: json }),
    /**
     * Whether the expression, as written, is a polynomial in the variables given, or in all its symbols:
     * `\\frac{x^2 - 1}{x - 1}` is not, though it simplifies to one.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('ax^2 + b').isPolynomial() // true
     * await expr('\\frac{x}{a}').isPolynomial('x') // true
     * await expr('\\frac{x}{a}').isPolynomial() // false
     */
    isPolynomial: (...variables: string[]) => symapi.expr.isPolynomial({ expr: json, variables }),
    /**
     * Whether a polynomial of degree 2 in the variable given is written in vertex form,
     * `a(x - h)^2 + k`: with `x` only once.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('2(x - 1)^2 + 3').isVertexForm('x') // true
     * await expr('2x^2 - 4x + 5').isVertexForm('x') // false
     */
    isVertexForm: async (x: string) => {
      if (node(json).count(x) !== 1) return false
      return (await symapi.expr.degree({ expr: json, x }).catch(() => null)) === 2
    },
  }
}
