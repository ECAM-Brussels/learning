import {
  type ExpressionInput as CEExpressionInput,
  ComputeEngine,
  type MathJsonExpression,
} from '@cortex-js/compute-engine'
import stringify from 'safe-stable-stringify'
import * as v from 'valibot'
import { frenchIntervals } from './form'
import { isMathJsonFunction } from './mathjson'

export type MaybeAsync<T> = T | Promise<T>

export const ce = new ComputeEngine()

export function sanitize<T extends CEExpressionInput>(json: T): T {
  if (json === 'CatalanConstant') return 'G' as T
  if (json === 'i') return 'ImaginaryUnit' as T
  if (json === 'e') return 'ExponentialE' as T
  if (typeof json === 'number' || typeof json === 'string') return json
  if (Array.isArray(json)) return json.map(sanitize) as unknown as T
  return json
}

/**
 * Whether LaTeX was read as unfinished: with an error, or brackets left empty,
 * which MathLive writes as soon as a bracket is typed (`\left(\right)`, an empty `Delimiter`).
 */
export function hasErrorNode(json: MathJsonExpression): boolean {
  if (!isMathJsonFunction(json)) return false
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  return head === 'Error' || (head === 'Delimiter' && args.length === 0) || args.some(hasErrorNode)
}

export function parseValid(latex: string) {
  const json = ce.parse(latex, { form: 'raw' }).json
  return hasErrorNode(json) ? undefined : sanitize(json)
}

// Quantities and vectors also have `json` and `latex`: only this tells an expression apart.
export const brand = Symbol('expression')

type RawInput = string | number | MathJsonExpression

export const MathInput = v.union([
  v.pipe(
    v.union([v.string(), v.number()]),
    v.transform((input) => {
      // 3{,}14 is how LaTeX writes a decimal comma.
      const latex = String(input).replace(/(\d)\{,\}(\d)/g, '$1.$2')
      const json = ce.parse(latex, { form: 'raw' }).json
      const intervals = hasErrorNode(json) ? frenchIntervals(latex, parseValid) : undefined
      return { rawInput: input, json: sanitize(intervals ?? json) }
    }),
    v.check(
      ({ json }) => !hasErrorNode(json),
      ({ input }) => `Invalid LaTeX "${input.rawInput}": ${stringify(input.json)}`,
    ),
  ),
  v.pipe(
    v.tupleWithRest(
      [v.string()],
      v.custom<MathJsonExpression>(() => true),
    ),
    v.transform((json) => ({
      rawInput: sanitize<MathJsonExpression>(json),
      json: sanitize<MathJsonExpression>(json),
    })),
  ),
  v.pipe(
    v.custom<{ rawInput: RawInput; json: MathJsonExpression }>(
      (value) => typeof value === 'object' && value !== null && brand in value,
    ),
    v.transform(({ rawInput, json }) => ({ rawInput, json })),
  ),
  // Strict, so that a quantity or a vector is not taken for an expression.
  v.pipe(
    v.strictObject({
      rawInput: v.optional(
        v.union([v.string(), v.number(), v.custom<MathJsonExpression>(() => true)]),
      ),
      json: v.custom<MathJsonExpression>(() => true),
    }),
    v.transform(({ rawInput, json }) => ({
      rawInput: rawInput ?? sanitize(json),
      json: sanitize(json),
    })),
  ),
])
/**
 * What can be given where an expression is expected:
 * LaTeX such as `'x^2 - 1'`, a number, an expression of `expr` (whose `rawInput` and `json` it reads), or MathJSON.
 * Named, so that an editor shows its name rather than every form of MathJSON.
 */
export type ExprInput =
  | string
  | number
  | [string, ...MathJsonExpression[]]
  | { rawInput?: RawInput; json: MathJsonExpression }
export type MathInput = ExprInput
type Equals<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
// The name says what the schema reads, no more and no less.
true satisfies Equals<v.InferInput<typeof MathInput>, ExprInput>

export const readJson = (input: MathInput) => v.parse(MathInput, input).json

/** The content of each `\placeholder[id]{…}` of a math field's LaTeX, by id. */
export function extractPrompts(latex: string) {
  const prompts: Record<string, string> = {}
  const opening = /\\placeholder\[([^\]]*)\]\{/g
  for (let match; (match = opening.exec(latex));) {
    let depth = 1
    let end = opening.lastIndex
    for (; end < latex.length && depth > 0; end++) {
      if (latex[end] === '{' && latex[end - 1] !== '\\') depth++
      if (latex[end] === '}' && latex[end - 1] !== '\\') depth--
    }
    prompts[match[1]!] = latex.slice(opening.lastIndex, end - 1)
    opening.lastIndex = end
  }
  return prompts
}
