import type { MathJsonExpression } from '@cortex-js/compute-engine'
import { mapValues } from 'es-toolkit'
import type { QuantityMistake } from './quantity'

/**
 * The exponents of a dimension, in Compute Engine's order:
 * length, mass, time, electric current, temperature, amount of substance, luminous intensity.
 * A speed is `[1, 0, -1, 0, 0, 0, 0]`. Square roots make halves.
 */
export type DimensionVector = readonly [number, number, number, number, number, number, number]

export const DIMENSIONLESS: DimensionVector = [0, 0, 0, 0, 0, 0, 0]

/** An issue with a sentence for the student, as every `diagnose` gives them. */
export type Described = {
  /** What is wrong, in a French sentence for the student, which doesn't give the answer away: `say #issue.description`. */
  description: string
}

/** Why an expression makes no sense physically, whatever the values of its symbols. */
export type DimensionIssue = DimensionMistake & Described

type DimensionMistake =
  /** A symbol whose dimension wasn't given: for a student's answer, a quantity that isn't in the problem. */
  | { code: 'unknown-symbol'; symbol: string }
  /** Terms of a sum, or of a difference, that measure different things: a length plus a time. */
  | { code: 'sum'; dimensions: DimensionVector[] }
  /** A function, such as `sin` or `exp`, of something that has a dimension. */
  | { code: 'function'; name: string; dimension: DimensionVector }
  /** An exponent that has a dimension, or that isn't a number while the base has a dimension. */
  | { code: 'exponent'; dimension: DimensionVector }
  /** The sides of an equation, or of an inequality, that measure different things. */
  | { code: 'sides'; dimensions: [DimensionVector, DimensionVector] }
  /** An operation whose dimension isn't known, such as a derivative. */
  | { code: 'unsupported'; operator: string }

const add = (a: DimensionVector, b: DimensionVector, factor = 1) =>
  a.map((x, i) => x + factor * b[i]!) as unknown as DimensionVector
const scale = (a: DimensionVector, factor: number) =>
  a.map((x) => x * factor) as unknown as DimensionVector
export const sameDimension = (a: DimensionVector, b: DimensionVector) =>
  a.every((x, i) => Math.abs(x - b[i]!) < 1e-9)
const isDimensionless = (a: DimensionVector) => sameDimension(a, DIMENSIONLESS)

/** Functions whose argument, and value, are dimensionless. */
const DIMENSIONLESS_FUNCTIONS = new Set([
  'Sin',
  'Cos',
  'Tan',
  'Cot',
  'Sec',
  'Csc',
  'Arcsin',
  'Arccos',
  'Arctan',
  'Sinh',
  'Cosh',
  'Tanh',
  'Arsinh',
  'Arcosh',
  'Artanh',
  'Exp',
  'Ln',
  'Log',
  'Lg',
  'Lb',
  'Factorial',
])
const RELATIONS = new Set(['Equal', 'NotEqual', 'Less', 'LessEqual', 'Greater', 'GreaterEqual'])
const CONSTANTS = new Set(['Pi', 'ExponentialE', 'ImaginaryUnit'])

/** The value of an expression made of numbers only, such as the exponent `1/2`. */
function numeric(json: MathJsonExpression): number | undefined {
  if (typeof json === 'number') return json
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Compute Engine writes long numbers as { num }, which its MathJSON type leaves out.
  if (typeof json === 'object' && json !== null && !Array.isArray(json) && 'num' in json)
    return Number((json as { num: string }).num)
  if (json === 'Half') return 0.5
  if (!Array.isArray(json)) return undefined
  const [head, ...args] = json as unknown as [string, ...MathJsonExpression[]]
  const values = args.map(numeric)
  if (values.some((value) => value === undefined)) return undefined
  const [a, b] = values as number[]
  if (head === 'Negate') return -a!
  if (head === 'Divide' || head === 'Rational') return a! / b!
  if (head === 'Power') return a! ** b!
  if (head === 'Add') return (values as number[]).reduce((x, y) => x + y, 0)
  if (head === 'Multiply' || head === 'InvisibleOperator')
    return (values as number[]).reduce((x, y) => x * y, 1)
  return undefined
}

/**
 * The dimension of an expression in MathJSON, given those of its symbols,
 * with every issue found on the way: the dimension is `undefined` when there is one.
 * `Δx`, read as `Delta` times `x`, has the dimension of `x`.
 */
export function computeDimension(
  json: MathJsonExpression,
  symbols: Readonly<Record<string, DimensionVector>>,
): { dimension: DimensionVector | undefined; issues: DimensionIssue[] } {
  const issues: DimensionMistake[] = []

  const product = (args: MathJsonExpression[]) => {
    let total = DIMENSIONLESS
    for (let i = 0; i < args.length; i++) {
      // Δx is the symbol Delta, then x: it measures what x measures.
      if (args[i] === 'Delta' && !('Delta' in symbols) && typeof args[i + 1] === 'string') continue
      total = add(total, walk(args[i]!))
    }
    return total
  }

  const walk = (node: MathJsonExpression): DimensionVector => {
    if (numeric(node) !== undefined) return DIMENSIONLESS
    if (typeof node === 'string') {
      if (node in symbols) return symbols[node]!
      if (CONSTANTS.has(node)) return DIMENSIONLESS
      issues.push({ code: 'unknown-symbol', symbol: node })
      return DIMENSIONLESS
    }
    if (!Array.isArray(node)) {
      issues.push({ code: 'unsupported', operator: JSON.stringify(node) })
      return DIMENSIONLESS
    }
    const [head, ...args] = node as [string, ...MathJsonExpression[]]
    switch (head) {
      case 'Add':
      case 'Subtract':
      case 'Max':
      case 'Min': {
        const dimensions = args.map(walk)
        if (dimensions.some((d) => !sameDimension(d, dimensions[0]!)))
          issues.push({ code: 'sum', dimensions })
        return dimensions[0]!
      }
      case 'Negate':
      case 'Abs':
      case 'Delimiter':
      case 'Floor':
      case 'Ceil':
      case 'Round':
        return walk(args[0]!)
      case 'Multiply':
      case 'InvisibleOperator':
        return product(args)
      case 'Divide':
        return add(walk(args[0]!), walk(args[1]!), -1)
      case 'Sqrt':
        return scale(walk(args[0]!), 1 / 2)
      case 'Root': {
        const n = numeric(args[1]!)
        if (n === undefined) {
          issues.push({ code: 'exponent', dimension: walk(args[1]!) })
          return DIMENSIONLESS
        }
        return scale(walk(args[0]!), 1 / n)
      }
      case 'Power': {
        const base = walk(args[0]!)
        const n = numeric(args[1]!)
        if (n !== undefined) return scale(base, n)
        const exponent = walk(args[1]!)
        if (!isDimensionless(exponent) || !isDimensionless(base))
          issues.push({ code: 'exponent', dimension: exponent })
        return DIMENSIONLESS
      }
    }
    if (RELATIONS.has(head)) {
      const [left, right] = [walk(args[0]!), walk(args[1]!)]
      if (!sameDimension(left, right)) issues.push({ code: 'sides', dimensions: [left, right] })
      return left
    }
    if (DIMENSIONLESS_FUNCTIONS.has(head)) {
      for (const arg of args) {
        const dimension = walk(arg)
        if (!isDimensionless(dimension)) issues.push({ code: 'function', name: head, dimension })
      }
      return DIMENSIONLESS
    }
    issues.push({ code: 'unsupported', operator: head })
    return DIMENSIONLESS
  }

  const dimension = walk(json)
  return {
    dimension: issues.length === 0 ? dimension : undefined,
    issues: issues.map((issue) => ({ ...issue, description: describeDimension(issue) })),
  }
}

const BASE_UNITS = ['m', 'kg', 's', 'A', 'K', 'mol', 'cd']
const SUPERSCRIPT_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const superscript = (n: number) =>
  n === 1
    ? ''
    : Number.isInteger(n)
      ? String(n)
          .split('')
          .map((c) => (c === '-' ? '⁻' : SUPERSCRIPT_DIGITS[Number(c)]))
          .join('')
      : `^${n}`

/**
 * A dimension in plain text, as its coherent SI unit in base units, for feedback:
 * `m/s`, `kg·m/s²`. `written`, a unit given as text, is used as it is.
 */
export function unitText(dimension: DimensionVector, written?: unknown): string {
  if (typeof written === 'string') return written
  // Written as usual, kg before m: kg·m/s².
  const factors = (sign: 1 | -1) =>
    [1, 0, 2, 3, 4, 5, 6]
      .flatMap((i) =>
        dimension[i]! * sign > 0 ? [BASE_UNITS[i]! + superscript(dimension[i]! * sign)] : [],
      )
      .join('·')
  const [numerator, denominator] = [factors(1), factors(-1)]
  if (!denominator) return numerator || '1'
  return `${numerator || '1'}/${denominator.includes('·') ? `(${denominator})` : denominator}`
}

/** How a wrong number relates to the expected one, from the usual mistakes. */
export type NumericIssue<Suspect extends string = never> = NumericMistake<Suspect> & Described

export type NumericMistake<Suspect extends string = never> =
  /** The value one of the exercise's suspects gives: the answer to a known wrong reasoning. */
  | { code: 'suspect'; name: Suspect }
  | { code: 'sign' }
  /** Off by a power of ten, `10^exponent`: a unit or a prefix not converted, such as km in m. */
  | { code: 'power-of-ten'; exponent: number }
  /** Off by a common factor: 2, 4, π or 2π, or their inverses, as a forgotten ½ in ½mv². */
  | { code: 'factor'; factor: number }
  /** The square of the expected value, or its square root: a power forgotten or added. */
  | { code: 'power'; exponent: 2 | 0.5 }
  /** In degrees where radians were expected, or the other way round. */
  | { code: 'angle-unit'; written: 'deg' | 'rad' }
  /** None of the above. */
  | { code: 'unknown' }

/** How far from the expected number another may be: a distance, or a percentage of the expected number. */
export type NumericTolerance = number | `${number}%`

/** The distance a tolerance allows around the expected number. */
export const computeDistance = (tolerance: NumericTolerance, expected: number) =>
  typeof tolerance === 'number'
    ? tolerance
    : (Number(tolerance.slice(0, -1)) / 100) * Math.abs(expected)

/** Whether a difference is within a distance, its limit included, which rounding errors would otherwise leave out: 0.4 is 0.3 ± 0.1. */
export const isWithin = (difference: number, distance: number) =>
  Math.abs(difference) <= distance * (1 + 1e-9)

/**
 * The answer a known wrong reasoning gives, for `diagnose` to recognise:
 * alone, or with what the coach then says, the issue's `description`.
 */
export type Suspected<Value> = Value | { value: Value; description: string }

const isDescribed = <Value>(
  suspect: Suspected<Value>,
): suspect is { value: Value; description: string } =>
  typeof suspect === 'object' && suspect !== null && 'description' in suspect

/** Suspects whose values are read otherwise, such as in another unit, with their descriptions. */
export const mapSuspects = <Name extends string, Value>(
  suspects: Readonly<Record<Name, Suspected<Value>>> | undefined,
  read: (value: Value) => number,
): Record<Name, Suspected<number>> | undefined =>
  suspects &&
  mapValues(suspects, (suspect: Suspected<Value>) =>
    isDescribed(suspect) ? { ...suspect, value: read(suspect.value) } : read(suspect),
  )

const FACTORS = [2, 1 / 2, 4, 1 / 4, Math.PI, 1 / Math.PI, 2 * Math.PI, 1 / (2 * Math.PI)]

/**
 * Which usual mistake turns the expected number into the written one, if any:
 * `undefined` when they agree within the tolerance,
 * an absolute one, or a percentage of the expected number, 1 % by default.
 * The suspects are checked first, then the sign, powers of ten, factors, squares and angles;
 * an absolute tolerance holds for the suspects too, which are written with the same precision.
 */
export function diagnoseNumber<const Suspect extends string = never>(
  written: number,
  expected: number,
  options: {
    tolerance?: NumericTolerance | undefined
    suspects?: Readonly<Record<Suspect, Suspected<number>>> | undefined
  } = {},
): NumericIssue<Suspect> | undefined {
  const tolerance = options.tolerance ?? '1%'
  const relative =
    typeof tolerance === 'string'
      ? Number(tolerance.slice(0, -1)) / 100
      : expected === 0
        ? Infinity
        : tolerance / Math.abs(expected)
  const absolute = typeof tolerance === 'number' ? tolerance : relative * Math.abs(expected)
  if (Math.abs(written - expected) <= absolute) return undefined
  const near = (value: number, target: number) =>
    Math.abs(value - target) <= Math.max(relative * Math.abs(target), 1e-12)

  // A wrong number is written with the precision of a right one: an absolute tolerance holds for suspects too.
  const nearSuspect = (value: number) =>
    typeof tolerance === 'number' ? Math.abs(written - value) <= absolute : near(written, value)
  for (const [name, suspect] of Object.entries(options.suspects ?? {}) as [
    Suspect,
    Suspected<number>,
  ][]) {
    const { value, description } = isDescribed(suspect)
      ? suspect
      : { value: suspect, description: WRONG_RESULT }
    if (nearSuspect(value)) return { code: 'suspect', name, description }
  }
  return describeQuantityIssue(findUsualMistake(written, expected, near))
}

function findUsualMistake(
  written: number,
  expected: number,
  near: (value: number, target: number) => boolean,
): Exclude<NumericMistake, { code: 'suspect' }> {
  if (expected === 0) return { code: 'unknown' }
  if (near(written, -expected)) return { code: 'sign' }
  const ratio = written / expected
  const exponent = Math.round(Math.log10(Math.abs(ratio)))
  if (exponent !== 0 && ratio > 0 && near(ratio, 10 ** exponent))
    return { code: 'power-of-ten', exponent }
  for (const factor of FACTORS) if (near(ratio, factor)) return { code: 'factor', factor }
  if (near(written, expected ** 2)) return { code: 'power', exponent: 2 }
  if (expected > 0 && near(written, Math.sqrt(expected))) return { code: 'power', exponent: 0.5 }
  if (near(ratio, 180 / Math.PI)) return { code: 'angle-unit', written: 'deg' }
  if (near(ratio, Math.PI / 180)) return { code: 'angle-unit', written: 'rad' }
  return { code: 'unknown' }
}

const factorText = (factor: number) =>
  factor === Math.PI ? 'π' : factor === 2 * Math.PI ? '2π' : number(factor)

const number = (n: number) => n.toLocaleString('fr-BE', { maximumSignificantDigits: 6 })

function describeDimension(issue: DimensionMistake): string {
  switch (issue.code) {
    case 'unknown-symbol':
      return `La grandeur ${issue.symbol} ne figure pas dans l'énoncé.`
    case 'sum':
      return `On ne peut pas additionner ni soustraire des grandeurs qui ne se mesurent pas dans la même unité : ${issue.dimensions.map((d) => unitText(d)).join(', ')}.`
    case 'function':
      return `L'argument d'une fonction comme ${issue.name.toLowerCase()} doit être sans unité, pas en ${unitText(issue.dimension)}.`
    case 'exponent':
      return 'Un exposant doit être un nombre sans unité.'
    case 'sides':
      return `Les deux membres ne se mesurent pas dans la même unité : ${unitText(issue.dimensions[0])} et ${unitText(issue.dimensions[1])}.`
    case 'unsupported':
      return "L'expression contient une opération dont on ne connaît pas la dimension."
  }
}

/**
 * To how many decimals a number is rounded, in French, as a statement says it:
 * « à l'unité », « au dixième », « au centième », « à 3 décimales ».
 */
export function describeRounding(decimals: number): string {
  if (decimals === 0) return "à l'unité"
  if (decimals === 1) return 'au dixième'
  if (decimals === 2) return 'au centième'
  return `à ${decimals} décimales`
}

/** What a student reads of a result that none of the usual mistakes gives, or a suspect without a description. */
const WRONG_RESULT = "Le résultat n'est pas le bon."

/** How a wrong number or quantity relates to the expected one, with the sentence for the student. */
export const describeQuantityIssue = <Issue extends QuantityMistake>(
  issue: Issue,
): Issue & Described => ({ ...issue, description: writeDescription(issue) })

function writeDescription(issue: QuantityMistake): string {
  switch (issue.code) {
    case 'sign':
      return "Le résultat n'a pas le bon signe."
    case 'power-of-ten':
      return `Le résultat est ${number(10 ** Math.abs(issue.exponent))} fois trop ${issue.exponent > 0 ? 'grand' : 'petit'} : vérifiez les conversions d'unités.`
    case 'factor':
      return issue.factor > 1
        ? `Le résultat est ${factorText(issue.factor)} fois trop grand.`
        : `Le résultat est ${factorText(1 / issue.factor)} fois trop petit.`
    case 'power':
      return issue.exponent === 2
        ? 'Le résultat est le carré de la valeur attendue : une puissance est de trop.'
        : 'Le résultat est la racine carrée de la valeur attendue : il manque une puissance.'
    case 'angle-unit':
      return issue.written === 'deg'
        ? "Le résultat semble en degrés, alors qu'on l'attend en radians."
        : "Le résultat semble en radians, alors qu'on l'attend en degrés."
    case 'unknown':
      return WRONG_RESULT
    case 'dimension':
      return `Le résultat se mesure en ${issue.written}, alors qu'on attend une grandeur en ${issue.expected}.`
    case 'unit':
      return `Le résultat est juste, mais il faut l'exprimer en ${issue.expected}.`
    case 'significant-figures':
      return `Le résultat est juste, mais il faut l'écrire avec ${issue.expected} chiffres significatifs.`
  }
}
