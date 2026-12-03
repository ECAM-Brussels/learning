import type { MathJsonExpression } from '@cortex-js/compute-engine'

type Arguments = {
  0: []
  1: [MathJsonExpression]
  2: [MathJsonExpression, MathJsonExpression]
  3: [MathJsonExpression, MathJsonExpression, MathJsonExpression]
}

/**
 * Whether MathJSON is a function, `[operator, ...arguments]`, with as many arguments as `arity`
 * and one of `operators` if given.
 * Prefer it to `Array.isArray`, which narrows MathJSON's readonly lists to `any[]`.
 *
 * @example
 * isMathJsonFunction(json, 2, ['Add', 'Subtract']) // json is [operator, a, b]
 */
export function isMathJsonFunction(
  json: MathJsonExpression | undefined,
): json is readonly [string, ...MathJsonExpression[]]
export function isMathJsonFunction<N extends keyof Arguments>(
  json: MathJsonExpression | undefined,
  arity: N,
  operators?: readonly string[],
): json is readonly [string, ...Arguments[N]]
export function isMathJsonFunction(
  json: MathJsonExpression | undefined,
  arity?: number,
  operators?: readonly string[],
) {
  if (!Array.isArray(json)) return false
  if (arity !== undefined && json.length !== arity + 1) return false
  return !operators || operators.includes(json[0] as string)
}
