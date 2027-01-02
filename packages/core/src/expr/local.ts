import type { MathJsonExpression } from '@cortex-js/compute-engine'
import { ce } from './input'
import { isMathJsonFunction } from './mathjson'

/**
 * What Compute Engine decides in the browser, without asking SymAPI.
 * It answers only when it reads the expression as SymPy does and is sure: otherwise, `undefined`, and SymAPI decides.
 */

const CONSTANTS = new Set(['ExponentialE', 'Pi'])
const ARITHMETIC = new Set(['Add', 'Subtract', 'Multiply', 'Divide', 'Negate', 'Power', 'Rational'])
const TRIGONOMETRY = new Set(['Sin', 'Cos', 'Tan', 'Cot', 'Sec', 'Csc', 'Sinh', 'Cosh', 'Tanh'])
/** Functions whose identities hold only for some values, such as `ln(xy) = ln(x) + ln(y)`, where the two engines differ. */
const PARTIAL = new Set(['Ln', 'Log', 'Lb', 'Sqrt', 'Root', 'Abs', 'Arcsin', 'Arccos', 'Arctan'])
/** Those of them with no such exception among positive numbers. */
const OF_POSITIVES = new Set(['Ln', 'Log', 'Lb', 'Sqrt'])
/** Operations that change how an expression is written, not its value. */
const REWRITING = new Set(['Expand', 'Factor', 'Simplify'])

/** What Compute Engine differentiates slowly, or not at every point. */
const NOT_DIFFERENTIATED = /"(Abs|Log|Lb)"/

/** Beyond these, a phone could freeze for longer than SymAPI takes to answer. */
const MAX_SIZE = 60
const MAX_EXPONENT = 8
/** How long a decision may take, in milliseconds. */
const TIME_LIMIT = 100

const countNodes = (json: MathJsonExpression): number =>
  isMathJsonFunction(json) ? json.slice(1).reduce<number>((n, x) => n + countNodes(x), 1) : 1

/** A decimal as the fraction it is, as SymPy reads it, or `undefined` beyond the integers that JavaScript writes exactly. */
function readNumber(value: number): MathJsonExpression | undefined {
  const match = /^(-?\d+)(?:\.(\d+))?$/.exec(String(value))
  if (!match) return undefined
  const [, whole, decimals = ''] = match
  const numerator = Number(`${whole}${decimals}`)
  if (!Number.isSafeInteger(numerator)) return undefined
  return decimals ? ['Rational', numerator, 10 ** decimals.length] : numerator
}

/** The derivative, or `undefined` when Compute Engine leaves one to be computed. */
function differentiate(f: MathJsonExpression, x: string): MathJsonExpression | undefined {
  const derivative = ce.expr(['D', f, x]).evaluate().json
  return /"(D|Derivative|Apply|Error)"/.test(JSON.stringify(derivative)) ? undefined : derivative
}

/** The value of an expression, its operations carried out, in MathJSON that both engines read alike, or `undefined`. */
function readValue(json: MathJsonExpression): MathJsonExpression | undefined {
  if (typeof json === 'number') return readNumber(json)
  if (typeof json === 'string')
    return CONSTANTS.has(json) || ce.expr(json).unknowns.includes(json) ? json : undefined
  if (!isMathJsonFunction(json)) return undefined
  const [head, ...args] = json
  if (head === 'Subs' && args.length === 3) {
    const [f, x, value] = [readValue(args[0]!), args[1], readValue(args[2]!)]
    if (f === undefined || typeof x !== 'string' || value === undefined) return undefined
    return readValue(ce.expr(f, { form: 'raw' }).subs({ [x]: value }).json)
  }
  if (head === 'Derivative' && args.length === 2) {
    const f = readValue(args[0]!)
    if (
      f === undefined ||
      typeof args[1] !== 'string' ||
      NOT_DIFFERENTIATED.test(JSON.stringify(f))
    )
      return undefined
    return differentiate(f, args[1])
  }
  const operands = args.map(readValue)
  if (operands.includes(undefined)) return undefined
  const values = operands as MathJsonExpression[]
  if ((head === 'Delimiter' || REWRITING.has(head)) && values.length === 1) return values[0]
  // Compute Engine would read 3 followed by 1/2 as a mixed number, and f(x) as a function, where SymPy multiplies.
  if (head === 'InvisibleOperator') return ['Multiply', ...values]
  // The first value such as sin(pi/3) makes Compute Engine compute a table of them, longer than the time it is given.
  if ((TRIGONOMETRY.has(head) || head.startsWith('Arc')) && !values.some(hasUnknown))
    return undefined
  // The engines choose different roots of a negative number, such as (-1)^(2/3).
  if (head === 'Power' && !isInteger(values[1]!) && !isPositive(values[0]!) && !isHalf(values[1]!))
    return undefined
  if (head === 'Exp' && values.length === 1) return ['Power', 'ExponentialE', values[0]!]
  return ARITHMETIC.has(head) || TRIGONOMETRY.has(head) || PARTIAL.has(head)
    ? [head, ...values]
    : undefined
}

const hasUnknown = (json: MathJsonExpression) => ce.expr(json).unknowns.length > 0

/** Whether an expression holds a function, or a power, whose identities depend on the sign of what it is given. */
function hasPartial(json: MathJsonExpression): boolean {
  if (!isMathJsonFunction(json)) return false
  const [head, ...args] = json
  if (PARTIAL.has(head) && !(OF_POSITIVES.has(head) && args.every(isPositive))) return true
  if (head === 'Power' && !isInteger(args[1]!) && !isPositive(args[0]!)) return true
  return args.some(hasPartial)
}

const isInteger = (json: MathJsonExpression) =>
  Number.isInteger(json) || (!hasUnknown(json) && ce.expr(json).evaluate().isInteger === true)

const isHalf = (json: MathJsonExpression) =>
  ce
    .expr(json)
    .evaluate()
    .isSame(ce.expr(['Rational', 1, 2]))

const isPositive = (json: MathJsonExpression) =>
  !hasUnknown(json) && ce.expr(json).N().isPositive === true

const hasLargePower = (json: MathJsonExpression): boolean =>
  isMathJsonFunction(json) &&
  ((json[0] === 'Power' && typeof json[2] === 'number' && Math.abs(json[2]) > MAX_EXPONENT) ||
    json.slice(1).some(hasLargePower))

/** Positive, so that the conventions on negative numbers, such as the cube root of -8, don't matter. */
const SAMPLES = [
  [0.7312, 1.3729, 1.9171, 0.4137, 2.3019],
  [1.3141, 0.5713, 0.6967, 2.1173, 0.8311],
  [2.1713, 1.7189, 0.3253, 1.1317, 0.5923],
]
/** Far above the errors of rounding, so that a close decimal is left to SymAPI. */
const CLEAR_DIFFERENCE = 1e-6

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  Add: (...terms) => terms.reduce((a, b) => a + b, 0),
  Subtract: (a, b) => a - b,
  Multiply: (...factors) => factors.reduce((a, b) => a * b, 1),
  Divide: (a, b) => a / b,
  Rational: (a, b) => a / b,
  Negate: (a) => -a,
  Power: (a, b) => a ** b,
  Root: (a, n) => a ** (1 / n),
  Sqrt: (a) => Math.sqrt(a),
  Abs: (a) => Math.abs(a),
  Ln: (a) => Math.log(a),
  Log: (a, base = 10) => Math.log(a) / Math.log(base),
  Lb: (a) => Math.log2(a),
  Sin: (a) => Math.sin(a),
  Cos: (a) => Math.cos(a),
  Tan: (a) => Math.tan(a),
  Cot: (a) => 1 / Math.tan(a),
  Sec: (a) => 1 / Math.cos(a),
  Csc: (a) => 1 / Math.sin(a),
  Sinh: (a) => Math.sinh(a),
  Cosh: (a) => Math.cosh(a),
  Tanh: (a) => Math.tanh(a),
  Arcsin: (a) => Math.asin(a),
  Arccos: (a) => Math.acos(a),
  Arctan: (a) => Math.atan(a),
}

/**
 * The value of an expression for given numbers, `NaN` unless it and each of its parts are real and finite.
 * Compute Engine's own takes long for the first trigonometric function,
 * and is wrong on some roots of negative numbers, such as sqrt(-2) / -2.
 */
function computeReal(json: MathJsonExpression, values: Record<string, number>): number {
  if (typeof json === 'number') return json
  if (typeof json === 'string')
    return values[json] ?? { Pi: Math.PI, ExponentialE: Math.E }[json] ?? NaN
  if (!isMathJsonFunction(json)) return NaN
  const [head, ...args] = json
  const parts = args.map((arg) => computeReal(arg, values))
  const value = parts.every(Number.isFinite) ? FUNCTIONS[head]?.(...parts) : undefined
  return value !== undefined && Number.isFinite(value) ? value : NaN
}

/** Whether two expressions clearly have different values once their variables are given numbers. */
function differByNumbers(
  a: MathJsonExpression,
  b: MathJsonExpression,
  unknowns: string[],
): boolean {
  if (unknowns.length > SAMPLES[0]!.length) return false
  return SAMPLES.some((sample) => {
    const values = Object.fromEntries(unknowns.map((name, i) => [name, sample[i]!]))
    const [x, y] = [computeReal(a, values), computeReal(b, values)]
    return Math.abs(x - y) > CLEAR_DIFFERENCE * Math.max(1, Math.abs(x), Math.abs(y))
  })
}

/** What Compute Engine finds in the time it is given, or `undefined`. */
function decide<T>(compute: () => T | undefined): T | undefined {
  const { timeLimit } = ce
  ce.timeLimit = TIME_LIMIT
  try {
    return compute()
  } catch {
    return undefined
  } finally {
    ce.timeLimit = timeLimit
  }
}

/**
 * Whether two expressions are equal, when Compute Engine is sure:
 * `true` for an identity that holds for every value, `false` when their values differ for some positive numbers.
 *
 * @example
 * areEqual(expr('(x + 1)^2').json, expr('x^2 + 2x + 1').json) // true
 * areEqual(expr('x^2 + 1').json, expr('x^2').json) // false
 * areEqual(expr('\\ln(x^2)').json, expr('2\\ln(x)').json) // undefined, as it is false for a negative x
 */
export function areEqual(a: MathJsonExpression, b: MathJsonExpression): boolean | undefined {
  if (countNodes(a) + countNodes(b) > MAX_SIZE || hasLargePower(a) || hasLargePower(b))
    return undefined
  return decide(() => {
    const [first, second] = [readValue(a), readValue(b)]
    if (first === undefined || second === undefined) return undefined
    const [x, y] = [ce.expr(first), ce.expr(second)]
    if (x.unknowns.length === 0 && y.unknowns.length === 0) {
      const values = [x.evaluate(), y.evaluate()] as const
      if (values.some((value) => value.isFinite !== true)) return undefined
      if (values.every((value) => value.isRational === true)) return values[0].isSame(values[1])
    }
    if (x.isSame(y)) return true
    const unknowns = [...new Set([...x.unknowns, ...y.unknowns])]
    if (differByNumbers(first, second, unknowns)) return false
    if (hasPartial(first) || hasPartial(second)) return undefined
    return x.isEqual(y) === true ? true : undefined
  })
}

/** Whether an expression is a polynomial in `x` alone; `expanded`, a sum of terms rather than a product of sums. */
function isPolynomial(json: MathJsonExpression, x: string, expanded = false): boolean {
  if (typeof json === 'number' || json === x) return true
  if (!isMathJsonFunction(json)) return false
  const [head, ...args] = json
  const isSum = (arg: MathJsonExpression) => /"(Add|Subtract)"/.test(JSON.stringify(arg))
  const isPart = args.every((arg) => isPolynomial(arg, x, expanded))
  if (head === 'Add' || head === 'Subtract' || head === 'Negate' || head === 'Rational')
    return isPart
  if (expanded && args.some(isSum)) return false
  if (head === 'Multiply') return isPart
  if (head === 'Divide') return isPart && !hasUnknown(args[1]!)
  return head === 'Power' && isPart && typeof args[1] === 'number' && args[1] >= 0
}

/**
 * The LaTeX of an expansion, or of a derivative, that Compute Engine writes as SymPy does:
 * those of a polynomial in one variable, written out for a derivative.
 * SymPy writes the others better, such as (x + 1)^2 for (x + 1)(x + 1) in a factorisation.
 *
 * @example
 * writeResult(expr('(x + 1)^2').expand().json) // 'x^2+2x+1'
 */
export function writeResult(json: MathJsonExpression): string | undefined {
  if (!isMathJsonFunction(json) || (json[0] !== 'Expand' && json[0] !== 'Derivative'))
    return undefined
  const [head, operand, variable] = json as [string, MathJsonExpression, MathJsonExpression?]
  return decide(() => {
    if (countNodes(operand) > MAX_SIZE || hasLargePower(operand)) return undefined
    const f = readValue(operand)
    if (f === undefined) return undefined
    const x = variable ?? ce.expr(f).unknowns[0] ?? 'x'
    if (typeof x !== 'string' || !isPolynomial(f, x, head === 'Derivative')) return undefined
    return ce.expr(head === 'Expand' ? ['Expand', f] : ['D', f, x]).evaluate().latex
  })
}
