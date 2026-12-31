import { ComputeEngine, compile, type MathJsonExpression } from '@cortex-js/compute-engine'
import stringify from 'safe-stable-stringify'
import { expr, type Expression } from '.'
import type { Diagnosis } from './diagnosis'
import { isMathJsonFunction } from './mathjson'

type Json = MathJsonExpression

/** A frequent mistake in differentiating, named after what the student does. */
export type DerivativeMistakeCode =
  /** A constant term kept as it is: `(x^2 + 3)' = 2x + 3`. */
  | 'constant-kept'
  /** A product differentiated factor by factor: `(uv)' = u'v'`. */
  | 'product-as-product'
  /** One of the two terms of the product rule: `(uv)' = u'v`. */
  | 'product-one-term'
  /** A quotient differentiated as the quotient of the derivatives: `(u/v)' = u'/v'`. */
  | 'quotient-as-quotient'
  /** The terms of the quotient rule's numerator swapped: `(uv' - u'v) / v^2`. */
  | 'quotient-sign'
  /** The quotient rule without the square of its denominator: `(u'v - uv') / v`. */
  | 'quotient-no-square'
  /** The power rule without lowering the exponent: `(x^3)' = 3x^3`. */
  | 'power-exponent-kept'
  /** The power rule without the exponent as coefficient: `(x^3)' = x^2`. */
  | 'power-no-coefficient'
  /** An exponential differentiated as a power: `(e^x)' = xe^{x-1}`. */
  | 'exponential-as-power'
  /** An exponential of another base differentiated as `e^x`, without `ln a`: `(2^x)' = 2^x`. */
  | 'exponential-no-log'
  /** A logarithm of another base differentiated as `ln`: `(log x)' = 1/x`. */
  | 'log-base-forgotten'
  /** The sign of the derivative of `sin` or `cos` wrong: `(cos x)' = sin x`. */
  | 'trig-sign'
  /** A composition differentiated without the derivative of the inside: `(sin 3x)' = cos 3x`. */
  | 'chain-inner-forgotten'

/** A mistake, and the subexpression of the function, as written, where it is made. */
type DerivativeMistake = { code: DerivativeMistakeCode; at: Json }

type Candidate = { derivative: Json; mistakes: DerivativeMistake[] }

/** One way to differentiate a node: right without `code`, and from the derivatives of `parts`. */
type Variant = { code?: DerivativeMistakeCode; parts: Json[]; derivative: (d: Json[]) => Json }

const add = (...terms: Json[]): Json => ['Add', ...terms]
const subtract = (a: Json, b: Json): Json => ['Subtract', a, b]
const multiply = (...factors: Json[]): Json => ['Multiply', ...factors]
const divide = (a: Json, b: Json): Json => ['Divide', a, b]
const power = (a: Json, b: Json): Json => ['Power', a, b]
const negate = (a: Json): Json => ['Negate', a]

export const unwrap = (json: Json): Json =>
  isMathJsonFunction(json) && json[0] === 'Delimiter' && json[1] !== undefined
    ? unwrap(json[1])
    : json

export const dependsOn = (json: Json, x: string): boolean =>
  json === x || (isMathJsonFunction(json) && json.slice(1).some((arg) => dependsOn(arg, x)))

/** The rules of a power `u^n`, `n` a constant. */
function powerRules(u: Json, n: Json, x: string): Variant[] {
  const lowered = power(u, subtract(n, 1))
  return [
    { parts: [u], derivative: ([du]) => multiply(n, lowered, du!) },
    {
      code: 'power-exponent-kept',
      parts: [u],
      derivative: ([du]) => multiply(n, power(u, n), du!),
    },
    { code: 'power-no-coefficient', parts: [u], derivative: ([du]) => multiply(lowered, du!) },
    ...chainForgotten(u, x, () => multiply(n, lowered)),
  ]
}

/** The rules of an exponential `a^u`, `a` a constant. */
function exponentialRules(a: Json, u: Json, x: string): Variant[] {
  const isE = a === 'ExponentialE'
  const exponential = power(a, u)
  const outer = isE ? exponential : multiply(exponential, ['Ln', a])
  return [
    { parts: [u], derivative: ([du]) => multiply(outer, du!) },
    ...(isE
      ? []
      : [
          {
            code: 'exponential-no-log' as const,
            parts: [u],
            derivative: ([du]: Json[]) => multiply(exponential, du!),
          },
        ]),
    {
      code: 'exponential-as-power',
      parts: [u],
      derivative: ([du]) => multiply(u, power(a, subtract(u, 1)), du!),
    },
    ...chainForgotten(u, x, () => outer),
  ]
}

/** The rules of `g(u)`, from the derivative of `g` and those a student gives instead. */
function functionRules(
  u: Json,
  x: string,
  outer: (u: Json) => Json,
  wrong: Partial<Record<DerivativeMistakeCode, (u: Json) => Json>> = {},
): Variant[] {
  return [
    { parts: [u], derivative: ([du]) => multiply(outer(u), du!) },
    ...Object.entries(wrong).map(([code, g]) => ({
      code: code as DerivativeMistakeCode,
      parts: [u],
      derivative: ([du]: Json[]) => multiply(g(u), du!),
    })),
    ...chainForgotten(u, x, () => outer(u)),
  ]
}

/** The outer derivative alone, when the inside isn't the variable itself. */
const chainForgotten = (u: Json, x: string, outer: () => Json): Variant[] =>
  unwrap(u) === x ? [] : [{ code: 'chain-inner-forgotten', parts: [], derivative: outer }]

function productRules(factors: Json[], x: string): Variant[] {
  const constants = factors.filter((f) => !dependsOn(f, x))
  const variables = factors.filter((f) => dependsOn(f, x))
  const scale = (d: Json) => (constants.length ? multiply(...constants, d) : d)
  if (variables.length === 1) return [{ parts: variables, derivative: ([d]) => scale(d!) }]
  const [u, ...rest] = variables as [Json, ...Json[]]
  const v = rest.length === 1 ? rest[0]! : multiply(...rest)
  return [
    {
      parts: [u, v],
      derivative: ([du, dv]) => scale(add(multiply(du!, v), multiply(u, dv!))),
    },
    {
      code: 'product-as-product',
      parts: [u, v],
      derivative: ([du, dv]) => scale(multiply(du!, dv!)),
    },
    { code: 'product-one-term', parts: [u], derivative: ([du]) => scale(multiply(du!, v)) },
    { code: 'product-one-term', parts: [v], derivative: ([dv]) => scale(multiply(u, dv!)) },
  ]
}

function quotientRules(u: Json, v: Json, x: string): Variant[] {
  if (!dependsOn(v, x)) return [{ parts: [u], derivative: ([du]) => divide(du!, v) }]
  const numerator = (du: Json, dv: Json) => subtract(multiply(du, v), multiply(u, dv))
  return [
    { parts: [u, v], derivative: ([du, dv]) => divide(numerator(du!, dv!), power(v, 2)) },
    {
      code: 'quotient-sign',
      parts: [u, v],
      derivative: ([du, dv]) => divide(subtract(multiply(u, dv!), multiply(du!, v)), power(v, 2)),
    },
    {
      code: 'quotient-no-square',
      parts: [u, v],
      derivative: ([du, dv]) => divide(numerator(du!, dv!), v),
    },
    { code: 'quotient-as-quotient', parts: [u, v], derivative: ([du, dv]) => divide(du!, dv!) },
  ]
}

/** How the node may be differentiated, or `undefined` for a function these rules don't know. */
function rules(json: Json, x: string): Variant[] | undefined {
  if (!isMathJsonFunction(json)) return undefined
  const [head, ...args] = json
  const [u, b] = args
  if (u === undefined) return undefined
  switch (head) {
    case 'Negate':
      return [{ parts: [u], derivative: ([du]) => negate(du!) }]
    case 'Multiply':
    case 'InvisibleOperator':
      return productRules(args, x)
    case 'Divide':
      return b === undefined ? undefined : quotientRules(u, b, x)
    case 'Power':
      if (b === undefined) return undefined
      if (!dependsOn(b, x)) return powerRules(u, b, x)
      if (!dependsOn(u, x)) return exponentialRules(u, b, x)
      return [
        {
          parts: [u, b],
          derivative: ([du, db]) =>
            multiply(json, add(multiply(db!, ['Ln', u]), divide(multiply(b, du!), u))),
        },
      ]
    case 'Sqrt':
      return powerRules(u, ['Rational', 1, 2], x)
    case 'Root':
      return b === undefined ? undefined : powerRules(u, divide(1, b), x)
    case 'Exp':
      return exponentialRules('ExponentialE', u, x)
    case 'Sin':
      return functionRules(u, x, (w) => ['Cos', w], { 'trig-sign': (w) => negate(['Cos', w]) })
    case 'Cos':
      return functionRules(u, x, (w) => negate(['Sin', w]), { 'trig-sign': (w) => ['Sin', w] })
    case 'Tan':
      return functionRules(u, x, (w) => divide(1, power(['Cos', w], 2)))
    case 'Ln':
      return functionRules(u, x, (w) => divide(1, w))
    case 'Log':
      return functionRules(u, x, (w) => divide(1, multiply(w, ['Ln', b ?? 10])), {
        'log-base-forgotten': (w) => divide(1, w),
      })
    case 'Arcsin':
      return functionRules(u, x, (w) => divide(1, ['Sqrt', subtract(1, power(w, 2))]))
    case 'Arccos':
      return functionRules(u, x, (w) => negate(divide(1, ['Sqrt', subtract(1, power(w, 2))])))
    case 'Arctan':
      return functionRules(u, x, (w) => divide(1, add(1, power(w, 2))))
    default:
      return undefined
  }
}

/**
 * Every derivative of `json` with at most `max` mistakes, each with the mistakes that give it,
 * or `undefined` when it holds a function these rules don't know.
 */
function listCandidates(node: Json, x: string, max: number): Candidate[] | undefined {
  const json = unwrap(node)
  if (!dependsOn(json, x)) return [{ derivative: 0, mistakes: [] }]
  if (json === x) return [{ derivative: 1, mistakes: [] }]
  if (isMathJsonFunction(json) && (json[0] === 'Add' || json[0] === 'Subtract')) {
    const terms = json.slice(1).map((term) => listTermCandidates(term, x, max))
    if (terms.some((t) => t === undefined)) return undefined
    const build =
      json[0] === 'Add' ? (d: Json[]) => add(...d) : (d: Json[]) => subtract(d[0]!, d[1]!)
    return combine(terms as Candidate[][], [], max, build)
  }
  const variants = rules(json, x)
  if (!variants) return undefined
  const results: Candidate[] = []
  for (const variant of variants) {
    const parts = variant.parts.map((part) => listCandidates(part, x, max))
    if (parts.some((p) => p === undefined)) return undefined
    const own = variant.code ? [{ code: variant.code, at: node }] : []
    if (own.length <= max)
      results.push(...combine(parts as Candidate[][], own, max, variant.derivative))
  }
  return results
}

/** A term of a sum: a constant one may also be kept as it is. */
function listTermCandidates(term: Json, x: string, max: number) {
  const candidates = listCandidates(term, x, max)
  if (!candidates || dependsOn(term, x) || max < 1) return candidates
  return [
    ...candidates,
    { derivative: term, mistakes: [{ code: 'constant-kept' as const, at: term }] },
  ]
}

/** The candidates built from one candidate of each part, with at most `max` mistakes in all. */
function combine(
  parts: Candidate[][],
  own: DerivativeMistake[],
  max: number,
  build: (derivatives: Json[]) => Json,
): Candidate[] {
  let partial = [{ derivatives: [] as Json[], mistakes: own }]
  for (const candidates of parts) {
    partial = partial.flatMap((p) =>
      candidates
        .filter((c) => p.mistakes.length + c.mistakes.length <= max)
        .map((c) => ({
          derivatives: [...p.derivatives, c.derivative],
          mistakes: [...p.mistakes, ...c.mistakes],
        })),
    )
  }
  return partial.map((p) => ({ derivative: build(p.derivatives), mistakes: p.mistakes }))
}

const ce = new ComputeEngine()

/** Points spread on both sides of 0, away from the usual special values, where both functions are compared. */
const POINTS = [0.37, 0.83, 1.41, 1.97, 2.63, 3.29, -0.71, -1.53, -2.47]

/** The values of `json` at `POINTS`, `NaN` where it is undefined, or `undefined` if it can't be evaluated. */
export function evaluate(json: Json, x: string): number[] | undefined {
  try {
    const { success, run } = compile(ce.expr(json))
    if (!success || !run) return undefined
    return POINTS.map((t) => {
      const value: unknown = run({ [x]: t })
      return typeof value === 'number' ? value : Number.NaN
    })
  } catch {
    return undefined
  }
}

/** Whether two functions take the same values wherever both are defined, at three points at least. */
export function haveSameValues(a: number[], b: number[]) {
  let compared = 0
  for (const [i, p] of a.entries()) {
    const q = b[i]!
    if (!Number.isFinite(p) || !Number.isFinite(q)) continue
    if (Math.abs(p - q) > 1e-8 * Math.max(1, Math.abs(p), Math.abs(q))) return false
    compared++
  }
  return compared >= 3
}

/**
 * The derivative of `json` with respect to `x`, built by the rules from the function as written,
 * or `undefined` when it holds a function these rules don't know.
 */
export function differentiate(json: Json, x: string): Json | undefined {
  return listCandidates(json, x, 0)?.[0]?.derivative
}

const key = (mistake: DerivativeMistake) => `${mistake.code} ${stringify(mistake.at)}`

/** Each mistake at each place once, the first of those given. */
const uniqueMistakes = (mistakes: DerivativeMistake[]) =>
  mistakes.filter((m, i) => mistakes.findIndex((other) => key(other) === key(m)) === i)

/**
 * The mistakes that give `answer` as the derivative: those of the fewest mistakes (one, else two)
 * that give a function equal to it, compared at a few points, whatever its form.
 */
function findMistakes(f: Json, answer: Json, x: string) {
  const values = evaluate(answer, x)
  const candidates = values && listCandidates(f, x, 2)
  if (!values || !candidates) return []
  for (const count of [0, 1, 2]) {
    const matches = candidates
      .filter((c) => c.mistakes.length === count)
      .filter((c) => {
        const expected = evaluate(c.derivative, x)
        return expected !== undefined && haveSameValues(values, expected)
      })
    if (matches.length) return matches.flatMap((c) => c.mistakes)
  }
  return []
}

/**
 * The mistakes one could make in differentiating `f` with respect to `x`, each with the `part` of the function where it would be,
 * and whether `answer` comes from it (`made`): in `\sin(3x)`, forgetting the inside, but no quotient rule to get wrong.
 * None is made when the answer is right, or when no known mistake gives it, such as an algebra slip.
 * Empty when `f` holds a function these rules don't know.
 *
 * @example
 * diagnoseDerivative(expr('\\sin(3x)'), expr('\\cos(3x)'), 'x')
 * // [
 * //   { name: 'chain-inner-forgotten', made: true, data: { part: expr('\\sin(3x)') } },
 * //   { name: 'trig-sign', made: false, data: { part: expr('\\sin(3x)') } },
 * // ]
 */
export function diagnoseDerivative(
  f: { json: Json },
  answer: { json: Json },
  x: string,
): Diagnosis<DerivativeMistakeCode, { part: Expression<'output'> }> {
  const made = findMistakes(f.json, answer.json, x)
  const possible = (listCandidates(f.json, x, 1) ?? []).flatMap((c) => c.mistakes)
  return uniqueMistakes([...made, ...possible]).map((mistake) => ({
    name: mistake.code,
    made: made.includes(mistake),
    data: { part: expr({ json: mistake.at }).asWritten() },
  }))
}

/** The terms of a sum, without their signs, however Compute Engine nests them as written: `x^2 + 3x - 1` is `x^2 + (3x - 1)`. */
const listTerms = (json: Json): Json[] =>
  isMathJsonFunction(json) && (json[0] === 'Add' || json[0] === 'Subtract')
    ? json.slice(1).flatMap(listTerms)
    : isMathJsonFunction(json, 1, ['Negate'])
      ? listTerms(json[1])
      : [json]

/** The rule that differentiates a function: a sum, a constant times a function, a product, a quotient, a composition, or a function of the table. */
export type DerivativeRule =
  'sum' | 'constant-multiple' | 'product' | 'quotient' | 'chain' | 'table'

/**
 * The rule that differentiates `f` at its top, as written, and the parts whose derivatives it needs, constants left out:
 * the terms of a sum, the two factors of a product (the first, and the others together, with `constant`, the product of its constant factors),
 * the numerator and denominator of a quotient,
 * or the inside of a composition, with `outer`, the outside function of `x`, for a composition of one inside.
 *
 * @example
 * findDerivativeRule(expr('x^2\\sin(3x)')) // { rule: 'product', parts: [['Power', 'x', 2], ['Sin', …]] }
 * findDerivativeRule(expr('\\sin(3x)')) // { rule: 'chain', parts: [['InvisibleOperator', 3, 'x']], outer: ['Sin', 'x'] }
 */
export function findDerivativeRule(
  f: { json: Json },
  x: string,
): { rule: DerivativeRule; parts: Json[]; outer?: Json; constant?: Json } {
  const json = unwrap(f.json)
  const found = (
    rule: DerivativeRule,
    parts: Json[],
    more: { outer?: Json; constant?: Json } = {},
  ) => ({
    rule,
    parts: parts.filter((part) => dependsOn(part, x)),
    ...more,
  })
  if (!isMathJsonFunction(json)) return found('table', [])
  const [head, ...args] = json
  const [u, b] = args
  const variables = args.filter((arg) => dependsOn(arg, x))
  switch (head) {
    case 'Add':
    case 'Subtract':
      return found('sum', listTerms(json))
    case 'Negate':
      return found('constant-multiple', args)
    case 'Multiply':
    case 'InvisibleOperator': {
      if (variables.length < 2) return found('constant-multiple', variables)
      const [first, ...rest] = variables as [Json, ...Json[]]
      const constants = args.filter((arg) => !dependsOn(arg, x))
      return found('product', [first, rest.length === 1 ? rest[0]! : multiply(...rest)], {
        ...(constants.length > 0 && {
          constant: constants.length === 1 ? constants[0]! : multiply(...constants),
        }),
      })
    }
    case 'Divide':
      return b !== undefined && dependsOn(b, x)
        ? found('quotient', args)
        : found('constant-multiple', [u!])
    case 'Power':
      if (b === undefined) return found('table', [])
      if (dependsOn(u!, x) && dependsOn(b, x)) return found('chain', args)
      if (dependsOn(u!, x))
        return unwrap(u!) === x
          ? found('table', [])
          : found('chain', [u!], { outer: ['Power', x, b] })
      return unwrap(b) === x ? found('table', []) : found('chain', [b], { outer: ['Power', u!, x] })
    default:
      return u === undefined || unwrap(u) === x
        ? found('table', [])
        : found('chain', [u], { outer: [head, x, ...args.slice(1)] })
  }
}
