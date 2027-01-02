import { type MathJsonExpression } from '@cortex-js/compute-engine'
import type { Context, Expr } from '.'
import { expression, hasInstructionOp, node, undecided } from '.'
import { writtenDecimals } from '../form'
import { MathInput, type MaybeAsync, readJson } from '../input'
import { areEqual } from '../local'
import { isMathJsonFunction } from '../mathjson'
import { computeDistance, isWithin, type NumericTolerance } from '../physics'
import symapi from '../symapi'

const isEquation = (json: MathJsonExpression) => isMathJsonFunction(json, 2, ['Equal'])

export function buildComparison({ json, written }: Context) {
  const compare = (comparison: 'gt' | 'geq' | 'lt' | 'leq') => (other: MathInput) =>
    undecided(symapi.expr.compare({ expr1: json, expr2: readJson(other), comparison }))

  return {
    /**
     * Whether the expression is greater than or equal to `other`, for every value of its symbols:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     *
     * @example
     * await expr('\\pi').geq(3) // true
     */
    geq: compare('geq'),
    /**
     * Whether the expression is greater than `other`, for every value of its symbols:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     *
     * @example
     * await expr('\\pi').gt(3) // true
     * await expr('x').gt(0) // undefined
     */
    gt: compare('gt'),
    /**
     * Whether the expression equals `other` mathematically, however each is written:
     * `(x - 2)(x - 3)` equals `(3 - x)(2 - x)` and `x^2 - 5x + 6`.
     * With a `tolerance`, whether a number is that close to `other`: at most that far, or a percentage of `other`,
     * `attempt == other ± 0.01` or `attempt == other ± 1%` in a `.step` file.
     * `other` is LaTeX or an expression, or a promise of one.
     * Compute Engine decides in the browser when it is sure, SymAPI otherwise, hence the promise.
     * Two equations are equal when they have the same solutions, as `isEquivalent` says,
     * and an equation never equals an expression.
     *
     * @example
     * await expr('(x - 2)(x - 3)').isEqual('x^2 - 5x + 6') // true
     * await expr('\\sqrt{2}').isEqual('1.414', { tolerance: 0.001 }) // true
     * await expr('99').isEqual(100, { tolerance: '1%' }) // true
     * // In a step, the usual correction:
     * grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.expr.diff())
     */
    isEqual: async (
      other: MaybeAsync<MathInput>,
      options: { tolerance?: NumericTolerance | Expr } = {},
    ) => {
      const { tolerance: given = 0 } = options
      const tolerance = typeof given === 'object' ? given.N() : given
      if (tolerance !== 0) {
        const applied = async (e: {
          json: MathJsonExpression
          apply: () => Promise<{ json: MathJsonExpression }>
        }) => (hasInstructionOp(e.json) ? (await e.apply()).json : e.json)
        const [a, b] = await Promise.all([applied(node(json)), applied(expression(await other))])
        return isWithin(
          node(['Subtract', a, b]).abs().N(),
          typeof tolerance === 'number' ? tolerance : computeDistance(tolerance, node(b).abs().N()),
        )
      }
      const second = readJson(await other)
      if (isEquation(json) && isEquation(second))
        return symapi.expr.equivalent({ expr1: json, expr2: second })
      if (isEquation(json) || isEquation(second)) return false
      return areEqual(json, second) ?? symapi.expr.equal({ expr1: json, expr2: second })
    },
    /**
     * Whether two equations have the same solutions,
     * as one is a nonzero multiple of the other:
     * `2x = 4` and `x = 2`.
     * Both must be equations;
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('2x = 4').isEquivalent('x = 2') // true
     */
    isEquivalent: async (other: MaybeAsync<MathInput>) =>
      symapi.expr.equivalent({ expr1: json, expr2: readJson(await other) }),
    /**
     * Whether the expression is a decimal number that rounds `value` to `decimals` decimals:
     * it is within half a unit of the last decimal of `value`,
     * and written with at most that many decimals.
     * Rounding 2.675 to 2.67 or to 2.68 both count, as either is a correct rounding.
     *
     * @example
     * await expr('3.14').isRoundingOf('\\pi', 2) // true
     * await expr('3.1416').isRoundingOf('\\pi', 2) // false: too many decimals
     * await expr('3.15').isRoundingOf('\\pi', 2) // false
     */
    isRoundingOf: async (value: MaybeAsync<MathInput>, decimals: number) => {
      const places = written === undefined ? undefined : writtenDecimals(written)
      if (places === undefined || places > decimals) return false
      const exact = expression(await value)
      const n = (hasInstructionOp(exact.json) ? await exact.apply() : exact).N()
      return Math.abs(node(json).N() - n) <= 0.5 * 10 ** -decimals * (1 + 1e-9)
    },
    /**
     * Whether an equality or an inequality is true.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('2^{10} > 1000').isTrue() // true
     */
    isTrue: () => symapi.expr.isTrue({ expr: json }),
    /**
     * Whether the expression is less than or equal to `other`, for every value of its symbols:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     *
     * @example
     * await expr('3').leq('\\pi') // true
     */
    leq: compare('leq'),
    /**
     * Whether the expression is less than `other`, for every value of its symbols:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     *
     * @example
     * await expr('3').lt('\\pi') // true
     */
    lt: compare('lt'),
  }
}
