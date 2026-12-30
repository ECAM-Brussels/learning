import { Expression, expression } from './expression'
import { MathInput } from './input'
import { set } from './set'

/**
 * Nothing, for nothing: `expr(undefined)` is `undefined`, for optional data.
 */
export function expr(input: undefined, type?: undefined): undefined
/**
 * A mathematical expression, from LaTeX, to compute with and to compare answers.
 * The result offers the operations of computer algebra,
 * which are either **transformations**, giving a new expression
 * (`expand`, `factor`, `simplify`, `diff`, `integrate`, `subs`…),
 * or **questions**, answered by a promise
 * (`isEqual`, `isFactored`, `isExpanded`, `checkRoot`…).
 * Transformations chain in the order one would say them,
 * and are carried out when the expression is displayed or compared:
 * `tex` shows the result, and `await` gets an answer.
 * Hover each operation for its description and an example.
 *
 * @example
 * const f = expr('x^2 - 5x + 6')
 * f.factor() // (x - 3)(x - 2)
 * expr('x^3').diff().subs({ x: 2 }) // 12
 * await f.isEqual('(x - 2)(x - 3)') // true
 * // In a page: the solution is computed, not written
 * {tex`f'(x) = ${f.diff()}`}
 * // In a step: the correction in one line
 * grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.f.diff())
 */
export function expr(input: MathInput, type?: undefined): Expression<'output'>
/**
 * A set, written in LaTeX: see `set`.
 *
 * @example
 * await expr('\\{-2, 2\\}', 'set').isEqual(expr('x^2 = 4').solve()) // true
 */
export function expr(input: MathInput, type: 'set'): ReturnType<typeof set>
export function expr(input?: MathInput, type?: 'set') {
  if (input === undefined) return undefined
  return type === 'set' ? set(input) : expression(input)
}
