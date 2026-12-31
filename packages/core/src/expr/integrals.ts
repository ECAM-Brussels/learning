import type { MathJsonExpression } from '@cortex-js/compute-engine'
import stringify from 'safe-stable-stringify'
import { expr, type Expression } from '.'
import { dependsOn, differentiate, evaluate, haveSameValues, unwrap } from './derivatives'
import type { Diagnosis } from './diagnosis'
import { isMathJsonFunction } from './mathjson'

type Json = MathJsonExpression

/** A frequent mistake in finding an antiderivative, named after what the student does. */
export type AntiderivativeMistakeCode =
  /** The derivative instead of an antiderivative: `∫x^3 = 3x^2`. */
  | 'differentiated'
  /** A power raised without dividing by the new exponent: `∫x^3 = x^4`. */
  | 'power-not-divided'
  /** The reciprocal of a power integrated as a logarithm: `∫1/x^2 = ln(x^2)`. */
  | 'reciprocal-power-as-log'
  /** A quotient integrated as the logarithm of its denominator, which its numerator doesn't differentiate: `∫1/(x^2+1) = ln(x^2+1)`. */
  | 'log-of-denominator'
  /** The sign of an antiderivative of `sin` or `cos` wrong: `∫sin x = cos x`. */
  | 'trig-sign'
  /** An exponential integrated as a power: `∫e^x = e^{x+1}/(x+1)`. */
  | 'exponential-as-power'
  /** An exponential of another base integrated as `e^x`, without dividing by `ln a`: `∫2^x = 2^x`. */
  | 'exponential-no-log'
  /** A linear inside `ax + b` left undivided by `a`: `∫cos(3x) = sin(3x)`. */
  | 'inner-not-divided'
  /** A linear inside multiplied by `a` rather than divided: `∫cos(3x) = 3sin(3x)`. */
  | 'inner-multiplied'
  /** A constant term kept as it is: `∫(x + 3) = x^2/2 + 3`. */
  | 'constant-kept'
  /** A product integrated factor by factor: `∫x e^x = x^2/2 · e^x`. */
  | 'product-as-product'
  /** A quotient integrated as the quotient of the antiderivatives. */
  | 'quotient-as-quotient'
  /** No mistake above, but the derivative of the answer is `factor` times the function: a constant factor wrong. */
  | 'coefficient'

/**
 * A mistake, and the subexpression of the function, as written, where it is made:
 * the whole function for `differentiated` found on the whole, and for `coefficient`, which also gives `factor`.
 */
type AntiderivativeMistake = { code: AntiderivativeMistakeCode; at: Json; factor?: number }

/** A wrong antiderivative of a term, and the mistake that gives it. */
type Wrong = { code: AntiderivativeMistakeCode; primitive: Json }

const add = (...terms: Json[]): Json => ['Add', ...terms]
const multiply = (...factors: Json[]): Json => ['Multiply', ...factors]
const divide = (a: Json, b: Json): Json => ['Divide', a, b]
const power = (a: Json, b: Json): Json => ['Power', a, b]
const negate = (a: Json): Json => ['Negate', a]

const isOne = (json: Json, x: string) => evaluate(json, x)?.every((value) => value === 1) ?? false

/** The coefficient `a` of a linear inside `ax + b`, its derivative, or `undefined` when it isn't linear. */
function findSlope(u: Json, x: string): Json | undefined {
  const du = differentiate(u, x)
  return du === undefined || dependsOn(du, x) ? undefined : du
}

/**
 * A function of the table at a linear inside, `g(ax + b)`: its antiderivative `G` as a function of the inside,
 * the mistakes particular to `g`, as functions of the inside, and the inside and its slope.
 */
type TableTerm = {
  inside: Json
  slope: Json
  G: (u: Json) => Json
  wrong: Partial<Record<AntiderivativeMistakeCode, (u: Json) => Json>>
}

/** The term as a function of the table at a linear inside, or `undefined`. */
function readTableTerm(term: Json, x: string): TableTerm | undefined {
  const json = unwrap(term)
  const at = (inside: Json, rest: Omit<TableTerm, 'inside' | 'slope'>) => {
    const slope = findSlope(inside, x)
    return slope === undefined ? undefined : { inside, slope, ...rest }
  }
  const powerOf = (u: Json, n: Json): TableTerm | undefined => {
    const values = evaluate(n, x)
    if (values === undefined) return undefined
    if (values[0] === -1) return at(u, { G: (w) => ['Ln', w], wrong: {} })
    return at(u, {
      G: (w) => divide(power(w, add(n, 1)), add(n, 1)),
      wrong: {
        'power-not-divided': (w) => power(w, add(n, 1)),
        ...(values[0]! <= -2 && { 'reciprocal-power-as-log': (w) => ['Ln', power(w, negate(n))] }),
      },
    })
  }
  if (json === x) return powerOf(x, 1)
  if (!isMathJsonFunction(json)) return undefined
  const [head, u, b] = json
  if (u === undefined) return undefined
  switch (head) {
    case 'Power':
      if (b === undefined) return undefined
      if (!dependsOn(b, x)) return powerOf(u, b)
      if (dependsOn(u, x)) return undefined
      return u === 'ExponentialE'
        ? at(b, {
            G: (w) => power('ExponentialE', w),
            wrong: {
              'exponential-as-power': (w) => divide(power('ExponentialE', add(w, 1)), add(w, 1)),
            },
          })
        : at(b, {
            G: (w) => divide(power(u, w), ['Ln', u]),
            wrong: {
              'exponential-no-log': (w) => power(u, w),
              'exponential-as-power': (w) => divide(power(u, add(w, 1)), add(w, 1)),
            },
          })
    case 'Exp':
      return readTableTerm(power('ExponentialE', u), x)
    case 'Sqrt':
      return powerOf(u, ['Rational', 1, 2])
    case 'Root':
      return b === undefined ? undefined : powerOf(u, divide(1, b))
    case 'Divide':
      if (b === undefined || dependsOn(u, x) || !dependsOn(b, x)) return undefined
      if (isMathJsonFunction(unwrap(b), 2, ['Power'])) {
        const [, base, n] = unwrap(b) as [string, Json, Json]
        if (!dependsOn(n, x)) return readTableTerm(multiply(u, power(base, negate(n))), x)
      }
      return readTableTerm(multiply(u, power(b, -1)), x)
    case 'Multiply':
    case 'InvisibleOperator': {
      // A constant times a power, as `\frac{1}{x^2}` becomes once divided out: `k u^n`.
      const constants = json.slice(1).filter((f) => !dependsOn(f, x))
      const variables = json.slice(1).filter((f) => dependsOn(f, x))
      if (variables.length !== 1 || constants.length === 0) return undefined
      const inner = readTableTerm(variables[0]!, x)
      if (!inner) return undefined
      const k = constants.length === 1 ? constants[0]! : multiply(...constants)
      const scale = (g: (u: Json) => Json) => (w: Json) => multiply(k, g(w))
      return {
        ...inner,
        G: scale(inner.G),
        wrong: Object.fromEntries(Object.entries(inner.wrong).map(([c, g]) => [c, scale(g)])),
      }
    }
    case 'Sin':
      return at(u, { G: (w) => negate(['Cos', w]), wrong: { 'trig-sign': (w) => ['Cos', w] } })
    case 'Cos':
      return at(u, { G: (w) => ['Sin', w], wrong: { 'trig-sign': (w) => negate(['Sin', w]) } })
    default:
      return undefined
  }
}

/** The right antiderivative of a term of the table, or `undefined`. */
function findTablePrimitive(term: Json, x: string): Json | undefined {
  if (!dependsOn(term, x)) return multiply(term, x)
  const found = readTableTerm(term, x)
  return found && divide(found.G(found.inside), found.slope)
}

/** The wrong antiderivatives of a term that is no sum, a constant factor taken out. */
function listWrongPrimitives(term: Json, x: string): Wrong[] {
  const json = unwrap(term)
  if (!dependsOn(json, x)) return [{ code: 'constant-kept', primitive: json }]
  const wrong: Wrong[] = []
  const derivative = differentiate(json, x)
  if (derivative !== undefined) wrong.push({ code: 'differentiated', primitive: derivative })
  const table = readTableTerm(json, x)
  if (table) {
    const { inside, slope, G } = table
    for (const [code, g] of Object.entries(table.wrong))
      wrong.push({ code: code as AntiderivativeMistakeCode, primitive: divide(g(inside), slope) })
    if (!isOne(slope, x)) {
      wrong.push({ code: 'inner-not-divided', primitive: G(inside) })
      wrong.push({ code: 'inner-multiplied', primitive: multiply(slope, G(inside)) })
    }
    return wrong
  }
  if (isMathJsonFunction(json)) {
    const [head, ...args] = json
    const variables = args.filter((arg) => dependsOn(arg, x))
    if ((head === 'Multiply' || head === 'InvisibleOperator') && variables.length >= 2) {
      const constants = args.filter((arg) => !dependsOn(arg, x))
      const primitives = variables.map((f) => findTablePrimitive(f, x))
      if (primitives.every((p) => p !== undefined))
        wrong.push({ code: 'product-as-product', primitive: multiply(...constants, ...primitives) })
    }
    if (head === 'Divide' && args.length === 2 && dependsOn(args[1]!, x)) {
      const [u, v] = args as [Json, Json]
      if (!dependsOn(u, x))
        wrong.push({ code: 'log-of-denominator', primitive: multiply(u, ['Ln', v]) })
      const [U, V] = [findTablePrimitive(u, x), findTablePrimitive(v, x)]
      if (dependsOn(u, x) && U !== undefined && V !== undefined)
        wrong.push({ code: 'quotient-as-quotient', primitive: divide(U, V) })
    }
  }
  return wrong
}

/** A mistake on one term of `json`, and the function the student integrated in fact, the term replaced. */
type Variant = { mistake: AntiderivativeMistake; integrand: Json }

/**
 * The function's variants with one mistake each, on a term in a linear context
 * (a term of a sum, a function times a constant), where integrating it wrong changes only that term.
 */
function listVariants(node: Json, x: string): Variant[] {
  const json = unwrap(node)
  if (isMathJsonFunction(json)) {
    const [head, ...args] = json
    const replace = (i: number) => (variant: Variant) => ({
      ...variant,
      integrand: [head, ...args.map((arg, j) => (j === i ? variant.integrand : arg))] as Json,
    })
    if (head === 'Add' || head === 'Subtract')
      return args.flatMap((arg, i) => listVariants(arg, x).map(replace(i)))
    if (head === 'Negate' && args[0] !== undefined) return listVariants(args[0], x).map(replace(0))
    if (head === 'Divide' && args.length === 2 && !dependsOn(args[1]!, x))
      return listVariants(args[0]!, x).map(replace(0))
    if (head === 'Multiply' || head === 'InvisibleOperator') {
      const variables = args.flatMap((arg, i) => (dependsOn(arg, x) ? [i] : []))
      if (variables.length === 1)
        return listVariants(args[variables[0]!]!, x).map(replace(variables[0]!))
    }
  }
  return listWrongPrimitives(json, x).flatMap(({ code, primitive }) => {
    const integrand = differentiate(primitive, x)
    return integrand === undefined ? [] : [{ mistake: { code, at: node }, integrand }]
  })
}

const key = (mistake: AntiderivativeMistake) => `${mistake.code} ${stringify(mistake.at)}`

/** Each mistake at each place once, the first of those given. */
const uniqueMistakes = (mistakes: AntiderivativeMistake[]) =>
  mistakes.filter((m, i) => mistakes.findIndex((other) => key(other) === key(m)) === i)

/**
 * The mistakes that give `answer` as an antiderivative, found by differentiating it:
 * the function it is an antiderivative of is `f` with a term integrated wrong,
 * the derivative of `f` (`differentiated`), or `f` times a constant (`coefficient`, with its `factor`).
 * A constant in the answer, such as `+ C`, doesn't matter.
 */
function findMistakes(f: Json, answer: Json, x: string): AntiderivativeMistake[] {
  const derivative = differentiate(answer, x)
  const values = derivative === undefined ? undefined : evaluate(derivative, x)
  const expected = evaluate(f, x)
  if (!values || !expected || haveSameValues(values, expected)) return []
  const matches = listVariants(f, x).filter(({ integrand }) => {
    const variant = evaluate(integrand, x)
    return variant !== undefined && haveSameValues(values, variant)
  })
  if (matches.length) return matches.map((m) => m.mistake)
  const second = differentiate(f, x)
  const secondValues = second === undefined ? undefined : differentiate(second, x)
  const derivativeOfF = secondValues === undefined ? undefined : evaluate(secondValues, x)
  if (derivativeOfF && haveSameValues(values, derivativeOfF))
    return [{ code: 'differentiated', at: f }]
  const factor = findConstantRatio(values, expected)
  return factor === undefined ? [] : [{ code: 'coefficient', at: f, factor }]
}

/**
 * The mistakes one could make in integrating `f` with respect to `x`, each with the `part` of the function where it would be,
 * and whether `answer` comes from it (`made`), as `diagnoseDerivative` does.
 * A constant factor wrong, `coefficient`, can happen in any function: once made, it gives the `factor`.
 * None is made when the answer is right, when no known mistake gives it,
 * or when it holds a function these rules can't differentiate.
 *
 * @example
 * diagnoseAntiderivative(expr('\\cos(3x)'), expr('\\sin(3x) + C'), 'x')
 * // [
 * //   { name: 'inner-not-divided', made: true, data: { part: expr('\\cos(3x)') } },
 * //   { name: 'trig-sign', made: false, data: { part: expr('\\cos(3x)') } }, …
 * // ]
 */
export function diagnoseAntiderivative(
  f: { json: Json },
  answer: { json: Json },
  x: string,
): Diagnosis<AntiderivativeMistakeCode, { part: Expression<'output'>; factor?: number }> {
  const made = findMistakes(f.json, answer.json, x)
  const possible = [
    ...listVariants(f.json, x).map((variant) => variant.mistake),
    { code: 'coefficient' as const, at: f.json },
  ]
  return uniqueMistakes([...made, ...possible]).map((mistake) => ({
    name: mistake.code,
    made: made.includes(mistake),
    data: {
      part: expr({ json: mistake.at }).asWritten(),
      ...(mistake.factor === undefined ? {} : { factor: mistake.factor }),
    },
  }))
}

/** The constant `k` such that `a = k b` wherever both are defined and `b` isn't 0, at three points at least, other than 1. */
function findConstantRatio(a: number[], b: number[]) {
  const ratios = a.flatMap((p, i) => {
    const q = b[i]!
    return Number.isFinite(p) && Number.isFinite(q) && Math.abs(q) > 1e-9 ? [p / q] : []
  })
  const [k] = ratios
  if (k === undefined || ratios.length < 3) return undefined
  if (ratios.some((r) => Math.abs(r - k) > 1e-8 * Math.max(1, Math.abs(k)))) return undefined
  return Math.abs(k - 1) < 1e-8 ? undefined : Math.round(k * 1e6) / 1e6
}

/**
 * An antiderivative of `f` found by the table and linearity alone (sums, constant factors, a linear inside),
 * or `undefined` when a term needs a technique, such as a product or a composition.
 *
 * @example
 * integrateByTable(expr('3x^2 + \\cos(2x)')) // x^3 + \sin(2x) / 2, as MathJSON
 * integrateByTable(expr('x e^x')) // undefined
 */
export function integrateByTable(f: { json: Json }, x: string): Json | undefined {
  const json = unwrap(f.json)
  if (!isMathJsonFunction(json)) return findTablePrimitive(json, x)
  const [head, ...args] = json
  const each = () => {
    const primitives = args.map((arg) => integrateByTable({ json: arg }, x))
    return primitives.every((p) => p !== undefined) ? primitives : undefined
  }
  switch (head) {
    case 'Add':
      return each() && add(...each()!)
    case 'Subtract': {
      const [a, b] = each() ?? []
      return a === undefined || b === undefined ? undefined : ['Subtract', a, b]
    }
    case 'Negate': {
      const [a] = each() ?? []
      return a === undefined ? undefined : negate(a)
    }
    case 'Divide':
      if (args.length === 2 && !dependsOn(args[1]!, x)) {
        const a = integrateByTable({ json: args[0]! }, x)
        return a === undefined ? undefined : divide(a, args[1]!)
      }
      return findTablePrimitive(json, x)
    case 'Multiply':
    case 'InvisibleOperator': {
      const variables = args.filter((arg) => dependsOn(arg, x))
      if (variables.length !== 1) return findTablePrimitive(json, x)
      const a = integrateByTable({ json: variables[0]! }, x)
      return a === undefined ? undefined : multiply(...args.filter((arg) => !dependsOn(arg, x)), a)
    }
    default:
      return findTablePrimitive(json, x)
  }
}

/**
 * The inside `ax + b` of a function of the table at a linear inside, such as `3x` in `\cos(3x)`, and its slope `a`,
 * or `undefined` when the function is none, or its inside is `x + b`.
 */
export function findLinearInside(
  f: { json: Json },
  x: string,
): { inside: Json; slope: Json } | undefined {
  const found = readTableTerm(f.json, x)
  return !found || isOne(found.slope, x) ? undefined : { inside: found.inside, slope: found.slope }
}
