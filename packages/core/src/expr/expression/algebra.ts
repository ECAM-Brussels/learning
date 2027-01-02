import { isNumber, type MathJsonExpression } from '@cortex-js/compute-engine'
import { mapValues } from 'es-toolkit'
import * as v from 'valibot'
import type { Context } from '.'
import { expression, hasInstructionOp, node, undecided, writtenNode } from '.'
import { ce, MathInput, readJson, sanitize } from '../input'
import { isMathJsonFunction } from '../mathjson'
import { set } from '../set'
import symapi from '../symapi'
import { writeCoefficients } from '../written'

/**
 * Whether a number belongs to ℤ, ℕ, ℚ or ℝ, as Compute Engine decides it in the browser;
 * `undefined` for anything else, which SymAPI decides.
 * Compute Engine takes a decimal such as 2.5 for an irrational: it only answers `true` for ℚ.
 */
function numberIn(json: MathJsonExpression, set: MathJsonExpression): boolean | undefined {
  const value = ce.expr(json).evaluate()
  if (!isNumber(value)) return undefined
  if (set === 'Integers') return value.isInteger
  if (set === 'NonNegativeIntegers')
    return value.isInteger === false || value.isNonNegative === false
      ? false
      : value.isInteger && value.isNonNegative
  if (set === 'RealNumbers') return value.isReal
  if (set === 'RationalNumbers') return value.isRational ? true : undefined
  return undefined
}

export function buildAlgebra({ json, variable }: Context) {
  return {
    /**
     * Whether `root` is a root:
     * whether the expression is 0 when its variable is replaced by it,
     * the one given or else its only unknown.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x^2 - 4').checkRoot(2) // true
     * await expr('t^2 - 4').checkRoot(3, 't') // false
     */
    checkRoot: (root: MathInput, x?: string) =>
      node(json)
        .subs({ [variable(x)]: root })
        .isEqual(0),
    /**
     * The coefficients of a polynomial in the variable given, or else its only unknown, as expressions,
     * that of degree 0 first: the coefficient of `x^n` is at index `n`.
     * It rejects an expression that is not a polynomial in that variable.
     * SymAPI decides, hence the promise.
     *
     * @example
     * const [c, b, a] = await expr('2x^2 - 3x + 1').coefficients() // 1, -3, 2
     * // The discriminant:
     * b.multiply(b).subtract(a.multiply(c).multiply(4))
     */
    coefficients: async (x?: string) =>
      (await symapi.expr.coefficients({ expr: json, x: variable(x) })).map((c) =>
        expression({ json: c }),
      ),
    /**
     * The real roots shared with `other`, as LaTeX strings.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x^2 - 1').commonRoots('x^2 + x') // ['-1']
     */
    commonRoots: (other: MathInput) =>
      symapi.expr.commonRoots({ expr1: json, expr2: readJson(other) }),
    /**
     * The degree of a polynomial in the variable given, or else its only unknown, and `-Infinity` for 0.
     * It rejects an expression that is not a polynomial in that variable.
     *
     * @example
     * await expr('3x^4 - x').degree() // 4
     * await expr('x^2 y').degree('y') // 1
     */
    degree: (x?: string) =>
      symapi.expr.degree({ expr: json, x: variable(x) }).then((d) => d ?? -Infinity),
    /**
     * The change of the expression between two values of a variable, simplified:
     * `f(b) - f(a)`, as when computing an integral from an antiderivative.
     *
     * @example
     * expr('x^2').delta('x', 1, 3) // 8
     */
    delta: (x: string, a: MathInput, b: MathInput) => {
      const f = (t: MathInput) => node(json).subs({ [x]: t }).json
      return node(['Subtract', f(b), f(a)]).simplify()
    },
    /**
     * The real numbers where the expression is defined, in the variable given or else its only unknown, as a set:
     * compare it with the set's `isEqual`.
     * SymAPI decides, hence the promise.
     *
     * @example
     * const domain = await expr('\\frac{1}{x - 1}').domain()
     * await domain.isEqual('\\mathbb{R} \\setminus \\{1\\}') // true
     * await domain.isEqual(']-\\infty, 1[ \\cup ]1, +\\infty[') // true
     */
    domain: async (x?: string) =>
      set({ json: await symapi.expr.domain({ expr: json, x: variable(x) }) }),
    /**
     * The expanded form, as a new expression.
     *
     * @example
     * expr('(x + 1)^2').expand() // x^2 + 2x + 1
     */
    expand: () => node(['Expand', json]),
    /**
     * The factored form, as a new expression.
     *
     * @example
     * expr('x^2 - 5x + 6').factor() // (x - 3)(x - 2)
     */
    factor: () => node(['Factor', json]),
    /**
     * Whether the expression belongs to a set, written in LaTeX:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     * A number in ℤ, ℕ, ℚ or ℝ is decided in the browser, without asking SymAPI.
     *
     * @example
     * await expr('3').in('\\mathbb{Z}') // true
     */
    in: async (set: MathInput) => {
      const local = numberIn(json, readJson(set))
      if (local !== undefined) return local
      return undecided(symapi.expr.inSet({ expr1: json, expr2: readJson(set) }))
    },
    /**
     * The roots, real by default and complex with `true`, as LaTeX strings.
     * It rejects an expression with infinitely many roots, such as `\\sin x`.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x^2 - 4').roots() // ['-2', '2']
     * await expr('x^2 + 1').roots(true) // ['i', '- i']
     */
    roots: (complex = false) => symapi.expr.roots({ expr: json, complex }),
    /**
     * The polynomial whose square is the expression, in all its symbols, with a positive sign,
     * or `null` if there is none: what it is the square of.
     * SymAPI decides, hence the promise.
     * For the square root of any expression, written `\\sqrt{…}`, see `sqrt`.
     *
     * @example
     * await expr('x^2 - 6x + 9').findSquareRoot() // x - 3
     * await expr('a^2 x^2').findSquareRoot() // ax
     * await expr('x^2 + 1').findSquareRoot() // null
     */
    findSquareRoot: async () => {
      const root = await symapi.expr.squareRoot({ expr: json })
      return root === null ? null : expression({ json: root })
    },
    /**
     * The simplified form, as a new expression.
     *
     * @example
     * expr('\\frac{x^2 - 1}{x - 1}').simplify() // x + 1
     */
    simplify: () => node(['Simplify', json]),
    /**
     * The expression with symbols replaced, each by LaTeX, a number or an expression.
     * It is displayed as written, with the signs and parentheses the values need: `2 \\cdot (-1) + 3`.
     * Into a derivative or an integral still pending, the substitution waits for it:
     * the derivative of `x^2` at 3 is 6.
     *
     * @example
     * expr('x^2 + y').subs({ x: 2, y: 'a' }) // 2^2 + a, displayed as written
     * await expr('x^2 + y').subs({ x: 2, y: 'a' }).isEqual('4 + a') // true
     * expr('x^2').diff().subs({ x: 3 }) // 6
     */
    subs: (rawSubstitutions: Record<string, MathInput>) => {
      const substitutions = mapValues(
        v.parse(v.record(v.string(), MathInput), rawSubstitutions),
        (v) => v.json,
      )
      // Instructions such as Derivative/Integrate bind their variable:
      // substituting into them directly would turn d/dx x^2 into d/d3 3^2.
      // Defer the substitution to sympy with a Subs node instead.
      if (hasInstructionOp(json)) {
        const keys = Object.keys(substitutions)
        if (keys.length === 0) return node(json)
        const values = keys.map((k) => substitutions[k]!)
        return node(
          keys.length === 1
            ? ['Subs', json, keys[0]!, values[0]!]
            : ['Subs', json, ['Tuple', ...keys], ['Tuple', ...values]],
        )
      }
      const substituted = sanitize(ce.expr(json, { form: 'raw' }).subs(substitutions).json)
      // A value still to be computed, such as a simplification, is displayed once it is.
      return hasInstructionOp(substituted)
        ? node(substituted)
        : writtenNode(writeCoefficients(substituted))
    },
    /**
     * The expression with symbols filled by expressions, LaTeX or numbers, all at once, displayed as `subs` does.
     * A filled symbol stands for what is written there, so an integral or a derivative computes with the value:
     * `subs` would put it in the result.
     * Give it symbols that the expression uses for nothing else, as `$\\int_0^1 #f dx$` does in a `.step` file.
     *
     * @example
     * expr('\\int_0^1 u dx').fill({ u: '2x' }) // 1, while `subs` gives 2x
     */
    fill: (rawValues: Record<string, MathInput>) => {
      const values = mapValues(v.parse(v.record(v.string(), MathInput), rawValues), (v) => v.json)
      const replace = (part: MathJsonExpression): MathJsonExpression => {
        if (typeof part === 'string') return Object.hasOwn(values, part) ? values[part]! : part
        if (!isMathJsonFunction(part)) return part
        const [head, ...operands] = part
        return [head, ...operands.map(replace)]
      }
      const filled = sanitize(replace(json))
      return hasInstructionOp(filled) ? node(filled) : writtenNode(writeCoefficients(filled))
    },
    /**
     * The solutions of the equation in `x`, or the variable given, as a set:
     * real by default, complex with `true`.
     * The set's `isEqual` compares it with another.
     *
     * @example
     * await expr('x^2 = 4').solve().isEqual('\\{-2, 2\\}') // true
     */
    solve: (x?: MathInput, complex = false) =>
      set(['Solve', json, readJson(x ?? variable()), complex ? 'ComplexNumbers' : 'RealNumbers']),
  }
}
