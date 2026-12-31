import { type MathJsonExpression } from '@cortex-js/compute-engine'
import {
  type DimensionVector,
  findNamedUnit,
  getExpressionDimension,
} from '@cortex-js/compute-engine/numerics'
import stringify from 'safe-stable-stringify'
import * as v from 'valibot'
import { node } from './expression'
import { significantFigures } from './form'
import { ce, extractPrompts, hasErrorNode, MathInput, readJson } from './input'
import {
  computeDistance,
  type Described,
  describeQuantityIssue,
  diagnoseNumber,
  type DimensionIssue,
  DIMENSIONLESS,
  type DimensionVector as Dimensions,
  isWithin,
  mapSuspects,
  type NumericIssue,
  type NumericMistake,
  type NumericTolerance,
  sameDimension,
  type Suspected,
  unitText,
} from './physics'

type QuantityJson = readonly ['Quantity', MathJsonExpression, MathJsonExpression]

const isQuantityJson = (json: unknown): json is QuantityJson =>
  Array.isArray(json) && json[0] === 'Quantity' && json.length === 3

export const Unit = v.pipe(
  v.custom<MathJsonExpression>(() => true),
  v.transform((rawUnit) => {
    const unit =
      typeof rawUnit === 'string' && rawUnit.includes('\\') ? ce.parse(rawUnit).json : rawUnit
    const json = ce.expr(['Quantity', 1, unit]).json
    return isQuantityJson(json) ? json[2] : unit
  }),
  // Compute Engine reads N (newton) inside a compound unit as its N() function and leaves an
  // Error node: reject it here, or isEqual would quietly grade every such answer as wrong.
  v.check(
    (unit) => !hasErrorNode(unit),
    ({ input }) => `Invalid unit: ${stringify(input)}`,
  ),
  // Compute Engine takes any symbol for a unit, but cannot convert an unknown one, even to itself.
  v.check(
    (unit) =>
      hasErrorNode(unit) ||
      isQuantityJson(ce.expr(['UnitConvert', ['Quantity', 1, unit], unit]).evaluate().json),
    ({ input }) => `Unknown unit: ${stringify(input)}`,
  ),
)
export type Unit = v.InferInput<typeof Unit>

const quantityJson = (magnitude: MathJsonExpression, unit: MathJsonExpression) =>
  ['Quantity', typeof magnitude === 'number' ? String(magnitude) : magnitude, unit] as const

/** A quantity, or what one is made from: `[magnitude, unit]`, `['Quantity', magnitude, unit]` or `{ magnitude, unit }`. */
const QuantityValue = v.union([
  v.pipe(
    v.custom<{ json: QuantityJson }>(
      (value) =>
        typeof value === 'object' &&
        value !== null &&
        'json' in value &&
        isQuantityJson(value.json),
    ),
    v.transform(({ json }) => json),
  ),
  v.pipe(
    v.tuple([v.literal('Quantity'), MathInput, Unit]),
    v.transform(([_, magnitude, unit]) => quantityJson(magnitude.json, unit)),
  ),
  v.pipe(
    v.tuple([MathInput, Unit]),
    v.transform(([magnitude, unit]) => quantityJson(magnitude.json, unit)),
  ),
  v.pipe(
    v.looseObject({ magnitude: MathInput, unit: Unit }),
    v.transform(({ magnitude, unit }) => quantityJson(magnitude.json, unit)),
  ),
])
export type QuantityLike = v.InferInput<typeof QuantityValue>

const QuantityArgs = v.union([
  v.pipe(
    v.tuple([v.literal('Quantity'), MathInput, Unit]),
    v.transform(([_, magnitude, unit]) => quantityJson(magnitude.json, unit)),
  ),
  v.pipe(
    v.tuple([MathInput, Unit]),
    v.transform(([magnitude, unit]) => quantityJson(magnitude.json, unit)),
  ),
  v.pipe(
    v.tuple([QuantityValue]),
    v.transform(([json]) => json),
  ),
])

/** The magnitude of a quantity as it was given, to read how it is written. */
function writtenMagnitude(raw: unknown[]): string | undefined {
  const [first, second] = raw
  if (Array.isArray(first) && first[0] === 'Quantity') return writtenMagnitude(first)
  const magnitude =
    first === 'Quantity'
      ? second
      : typeof first === 'object' && first !== null && 'magnitude' in first
        ? first.magnitude
        : first
  if (typeof magnitude === 'string' || typeof magnitude === 'number') return String(magnitude)
  if (typeof magnitude === 'object' && magnitude !== null && 'rawInput' in magnitude)
    return writtenMagnitude([magnitude.rawInput])
  return undefined
}

const SI_BASE_UNITS = ['m', 'kg', 's', 'A', 'K', 'mol', 'cd']

/** The coherent SI unit of a dimension: a named one, such as N or J, or a product of base units. */
export function unitDimension(unit: Unit): Dimensions {
  if (unit === 1) return DIMENSIONLESS
  const dimension = getExpressionDimension(v.parse(Unit, unit) as never)
  if (!dimension) throw new Error(`Cannot tell the dimension of ${stringify(unit)}`)
  return dimension
}

/** A dimension, as `dimension` gives it. */
export type Dimension = {
  /** The exponents of length, mass, time, current, temperature, amount and luminous intensity. */
  readonly vector: Dimensions
  readonly isDimensionless: boolean
  /** Its coherent SI unit in plain text, such as `m/s` or `kg·m/s²`, for feedback. */
  readonly text: string
  /** Its coherent SI unit in LaTeX. */
  latex: () => string
  /** Whether `unit` measures it. */
  measuresSameAs: (unit: Unit) => boolean
}

export function describeDimension(vector: Dimensions): Dimension {
  return {
    vector,
    isDimensionless: sameDimension(vector, DIMENSIONLESS),
    text: unitText(vector),
    latex: () =>
      sameDimension(vector, DIMENSIONLESS)
        ? '1'
        : // A quantity of 1 in the unit writes it upright, \\mathrm{N}, where the unit alone reads as a variable.
          ce
            .expr(['Quantity', 1, siUnit(vector as unknown as DimensionVector)], { form: 'raw' })
            .latex.replace(/^1\\,/, ''),
    measuresSameAs: (unit) => sameDimension(vector, unitDimension(unit)),
  }
}

/** How a quantity differs from the expected one: see `diagnose` on quantities. */
export type QuantityIssue<Suspect extends string = never> =
  NumericIssue<Suspect> | (QuantityMistake & Described)

/** What is wrong with a quantity, besides a suspect. */
export type QuantityMistake =
  | Exclude<NumericMistake, { code: 'suspect' }>
  /** Units that measure something else, in their coherent SI units: `m/s` for `m`. */
  | { code: 'dimension'; written: string; expected: string }
  /** The right value, but not in the unit asked for. */
  | { code: 'unit'; expected: string }
  /** The right value, with other than the expected number of significant figures. */
  | { code: 'significant-figures'; written: number | undefined; expected: number }

export type { Described, DimensionIssue, NumericIssue, NumericTolerance }

function siUnit(dimension: DimensionVector): MathJsonExpression {
  const named = findNamedUnit(dimension)
  if (named) return named
  const power = (unit: string, exponent: number): MathJsonExpression =>
    exponent === 1 ? unit : ['Power', unit, exponent]
  const product = (factors: MathJsonExpression[]): MathJsonExpression =>
    factors.length === 1 ? factors[0]! : ['Multiply', ...factors]
  const numerator = SI_BASE_UNITS.flatMap((unit, i) =>
    dimension[i]! > 0 ? [power(unit, dimension[i]!)] : [],
  )
  const denominator = SI_BASE_UNITS.flatMap((unit, i) =>
    dimension[i]! < 0 ? [power(unit, -dimension[i]!)] : [],
  )
  if (denominator.length === 0) return product(numerator)
  return ['Divide', numerator.length === 0 ? 1 : product(numerator), product(denominator)]
}

export function createQuantity(...rawQuantity: v.InferInput<typeof QuantityArgs>): Quantity {
  return buildQuantity(...rawQuantity)
}

function buildQuantity(...rawQuantity: v.InferInput<typeof QuantityArgs>) {
  const result = v.safeParse(QuantityArgs, rawQuantity)
  if (!result.success)
    throw new Error(
      `Invalid quantity ${JSON.stringify(rawQuantity)}:\n${JSON.stringify(result.issues, null, 2)}`,
    )
  const json = result.output

  function evaluate(method: string, ...args: MathJsonExpression[]) {
    return ce.expr([method, ...args]).evaluate().json
  }

  function apply(method: string, ...args: MathJsonExpression[]) {
    const json = evaluate(method, ...args)
    if (!isQuantityJson(json))
      throw new Error(
        `Expected a Quantity as result of applying ${method} to ${stringify(args)}, but got ${stringify(json)}`,
      )
    return createQuantity({ json: json[1] }, json[2])
  }

  const compatible = (other: QuantityJson) =>
    isQuantityJson(evaluate('UnitConvert', other, json[2]))

  /** Another quantity, or a number or an expression, which has no unit. */
  const operand = (other: QuantityLike | MathInput): MathJsonExpression => {
    const asQuantity = v.safeParse(QuantityValue, other)
    return asQuantity.success ? asQuantity.output : readJson(other as MathInput)
  }

  const asQuantityJson = (unitOrQuantity: Unit | QuantityLike): QuantityJson => {
    const asQuantity = v.safeParse(QuantityValue, unitOrQuantity)
    return asQuantity.success ? asQuantity.output : quantityJson(1, v.parse(Unit, unitOrQuantity))
  }

  /**
   * Compares with another quantity once both are in one unit,
   * `undefined` when they measure different things, or when a magnitude is not a number.
   */
  const compare =
    (holds: (difference: number) => boolean) =>
    // eslint-disable-next-line @typescript-eslint/require-await -- Async like an expression's `lt`, to be awaited the same way.
    async (rawOther: QuantityLike): Promise<boolean | undefined> => {
      const other = v.parse(QuantityValue, rawOther)
      if (!compatible(other)) return undefined
      const difference = apply('Subtract', json, other).magnitude.N()
      return Number.isNaN(difference) ? undefined : holds(difference)
    }

  return {
    /**
     * The quantity in another unit, measuring the same thing.
     *
     * @example
     * quantity('90', 'km/h').convert('m/s') // 25 m/s
     */
    convert: (unit: Unit) => apply('UnitConvert', json, v.parse(Unit, unit)),
    /**
     * The magnitude, as an expression, in the quantity's unit.
     */
    magnitude: node(json[1]),
    /**
     * The sum with another quantity, in a unit that measures the same thing:
     * the result is in the unit of the first.
     *
     * @example
     * quantity('1', 'km').add(['200', 'm']) // 1.2 km
     */
    add: (other: QuantityLike) => apply('Add', json, v.parse(QuantityValue, other)),
    /**
     * The difference with another quantity, in compatible units.
     */
    subtract: (other: QuantityLike) => apply('Subtract', json, v.parse(QuantityValue, other)),
    /**
     * The product with another quantity, or with a number, whose units multiply.
     *
     * @example
     * quantity('3', 'm').multiply(['2', 's']) // 6 m s
     * quantity('3', 'm').multiply(2) // 6 m
     */
    multiply: (other: QuantityLike | MathInput) => apply('Multiply', json, operand(other)),
    /**
     * The quotient by another quantity, or by a number, whose units divide:
     * a distance divided by a time is a speed.
     * Quantities that measure the same thing have no unit left:
     * compare their magnitudes in one unit instead.
     *
     * @example
     * quantity('100', 'km').divide(['2', 'h']) // 50 km/h
     */
    divide: (other: QuantityLike | MathInput) => apply('Divide', json, operand(other)),
    /**
     * One divided by the quantity: a frequency in Hz for a duration.
     * Compute Engine converts no unit such as `1/m`: it throws when the inverse has no unit of its own.
     *
     * @example
     * quantity('20', 'ms').inverse() // 50 Hz
     * quantity('2', 'm/s').inverse() // 0.5 s/m
     */
    inverse: () => {
      const invert = (json: QuantityJson) => evaluate('Divide', 1, json) as QuantityJson
      const inverted = invert(json)
      if (v.safeParse(Unit, inverted[2]).success)
        return createQuantity({ json: inverted[1] }, inverted[2])
      const dimension = unitDimension(json[2]).map((d) => (d === 0 ? 0 : -d))
      const unit = siUnit(dimension as unknown as DimensionVector)
      if (!v.safeParse(Unit, unit).success)
        throw new Error(
          `The inverse of a quantity in ${unitText(unitDimension(json[2]))} has no unit that can be computed with`,
        )
      const si = apply('UnitConvert', json, siUnit(unitDimension(json[2]) as never))
      return createQuantity({ json: invert(si.json)[1] }, unit)
    },
    /**
     * The quantity raised to a power, its unit too.
     *
     * @example
     * quantity('3', 'm').pow(2) // 9 m^2
     */
    pow: (exponent: MathInput) => apply('Power', json, readJson(exponent)),
    /**
     * Whether the quantity measures the same thing as a unit or another quantity:
     * a speed for `'km/h'`, whatever its own unit.
     * Use it to tell a wrong unit from a wrong value in feedback.
     *
     * @example
     * quantity('25', 'm/s').measuresSameAs('km/h') // true
     * quantity('25', 'm').measuresSameAs('km/h') // false
     */
    measuresSameAs: (unitOrQuantity: Unit | QuantityLike) =>
      compatible(asQuantityJson(unitOrQuantity)),
    /**
     * Whether the quantity is in that unit, or one equal to it:
     * for "donnez la réponse en km", which `isEqual` doesn't check.
     *
     * @example
     * quantity('1.2', 'km').isInUnit('km') // true
     * quantity('1200', 'm').isInUnit('km') // false
     * quantity('3', 'J').isInUnit('kg*m^2/s^2') // true
     */
    isInUnit: (unit: Unit) => {
      const target = v.parse(Unit, unit)
      if (!compatible(quantityJson(1, target))) return false
      const factor = createQuantity(1, json[2]).convert(target).magnitude.N()
      return Math.abs(factor - 1) < 1e-9
    },
    /**
     * Whether the magnitude is written with `n` significant figures, as in physics:
     * `0.0450` and `1.20 \\times 10^{3}` have 3, and `1200` has 2,
     * whose final zeros don't count without a decimal point.
     *
     * @example
     * quantity('9.81', 'm/s^2').hasSignificantFigures(3) // true
     */
    hasSignificantFigures: (n: number) => {
      const written = writtenMagnitude(rawQuantity)
      return written !== undefined && significantFigures(written) === n
    },
    /**
     * The quantity in coherent SI units:
     * a named unit when there is one, such as N or J, and base units otherwise.
     *
     * @example
     * quantity('90', 'km/h').toSI() // 25 m/s
     * quantity('2', 'kN').toSI() // 2000 N
     */
    toSI: () => {
      const dimension = getExpressionDimension(json[2] as string)
      if (!dimension) throw new Error(`Cannot tell the dimension of ${stringify(json[2])}`)
      return apply('UnitConvert', json, siUnit(dimension))
    },
    unit: json[2],
    json,
    /**
     * Whether the quantity equals another, in any unit that measures the same thing:
     * false when the units measure different things,
     * undefined when Compute Engine cannot tell (e.g. symbolic magnitudes).
     * The tolerance is in the unit of `other` unless it has its own,
     * or relative to `other`, as a percentage such as `'2%'`: `attempt == other ± 2%` in a `.step` file.
     *
     * @example
     * await quantity('9.81', 'm/s^2').isEqual(['10', 'm/s^2'], { tolerance: 0.5 }) // true
     * await quantity('98', 'cm').isEqual(['1', 'm'], { tolerance: '5%' }) // true
     */
    // eslint-disable-next-line @typescript-eslint/require-await -- Async like an expression's isEqual, to be awaited the same way.
    isEqual: async (
      rawOther: QuantityLike,
      options: { tolerance?: number | `${number}%` | QuantityLike } = {},
    ): Promise<boolean | undefined> => {
      const other = v.parse(QuantityValue, rawOther)
      if (!compatible(other)) return false
      const relative = (percentage: `${number}%`) =>
        createQuantity(computeDistance(percentage, node(other[1]).N()), other[2])
      const given = options.tolerance ?? 0
      const isPercentage = (t: typeof given): t is `${number}%` =>
        typeof t === 'string' && t.endsWith('%')
      const tolerance =
        typeof given === 'number'
          ? createQuantity(given, other[2])
          : isPercentage(given)
            ? relative(given)
            : createQuantity(given)
      if (!compatible(tolerance.json))
        throw new Error(
          `The tolerance ${stringify(tolerance.json)} is not in a unit compatible with ${stringify(json)}`,
        )
      const difference = apply('Subtract', json, other).convert(tolerance.unit).magnitude.abs().N()
      if (Number.isNaN(difference)) return undefined
      return isWithin(difference, tolerance.magnitude.N())
    },
    /**
     * Whether the quantity is greater than or equal to another, in any unit that measures the same thing:
     * `undefined` when the units measure different things.
     */
    geq: compare((difference) => difference >= 0),
    /**
     * Whether the quantity is greater than another, in any unit that measures the same thing:
     * `undefined` when the units measure different things.
     *
     * @example
     * await quantity('1', 'km').gt(['900', 'm']) // true
     */
    gt: compare((difference) => difference > 0),
    /**
     * Whether the quantity is less than or equal to another, in any unit that measures the same thing:
     * `undefined` when the units measure different things.
     */
    leq: compare((difference) => difference <= 0),
    /**
     * Whether the quantity is less than another, in any unit that measures the same thing:
     * `undefined` when the units measure different things.
     *
     * @example
     * await quantity('80', 'km/h').lt(['25', 'm/s']) // true
     */
    lt: compare((difference) => difference < 0),
    /**
     * Which usual mistake turns the expected quantity into this one, compared in the expected unit:
     * units that measure something else, then the mistakes of `diagnose` on expressions,
     * such as a unit not converted, `{ code: 'power-of-ten', exponent: 3 }`.
     * When the value is right, it can still be in another unit than `unit`, or have other than `figures` significant figures.
     * `undefined` when nothing is wrong. The tolerance is absolute in the expected unit, or a percentage, 1 % by default.
     * Its `description` says it to the student, in French.
     *
     * @example
     * quantity('1200', 'm').diagnose(['1.2', 'm'], { unit: 'm' }) // { code: 'power-of-ten', exponent: 3, description: 'Le résultat est 1 000 fois trop grand…' }
     * quantity('1.2', 'km').diagnose(['1200', 'm'], { unit: 'm' }) // { code: 'unit', expected: 'm', … }
     */
    diagnose: <const Suspect extends string = never>(
      rawExpected: QuantityLike,
      options: {
        tolerance?: NumericTolerance
        suspects?: Readonly<Record<Suspect, Suspected<QuantityLike>>>
        unit?: Unit
        figures?: number
      } = {},
    ): QuantityIssue<Suspect> | undefined => {
      const expected = createQuantity(rawExpected)
      const unit = expected.unit
      if (!compatible(expected.json))
        return describeQuantityIssue({
          code: 'dimension',
          written: unitText(unitDimension(json[2])),
          expected: unitText(unitDimension(unit)),
        })
      const inExpectedUnit = (q: QuantityLike) => createQuantity(q).convert(unit).magnitude.N()
      const numeric = diagnoseNumber(
        createQuantity(...rawQuantity)
          .convert(unit)
          .magnitude.N(),
        expected.magnitude.N(),
        {
          tolerance: options.tolerance,
          suspects: mapSuspects(options.suspects, inExpectedUnit),
        },
      )
      if (numeric) return numeric
      if (options.unit !== undefined && !createQuantity(...rawQuantity).isInUnit(options.unit))
        return describeQuantityIssue({
          code: 'unit',
          expected: unitText(unitDimension(options.unit), options.unit),
        })
      if (
        options.figures !== undefined &&
        !createQuantity(...rawQuantity).hasSignificantFigures(options.figures)
      ) {
        const written = writtenMagnitude(rawQuantity)
        return describeQuantityIssue({
          code: 'significant-figures',
          written: written === undefined ? undefined : significantFigures(written),
          expected: options.figures,
        })
      }
      return undefined
    },
    /**
     * The quantity in LaTeX, magnitude and unit.
     */
    latex: () => ce.expr(json, { form: 'raw' }).latex,
    /**
     * The quantity with a numeric magnitude, rounded to `precision` decimals if given.
     */
    N: (precision?: number) => createQuantity(node(json[1]).N(precision), json[2]),
    rawInput: rawQuantity,
    toJSON: () => rawQuantity,
  }
}

/** A physical quantity, as `quantity` makes it, named so that an editor shows its name rather than its operations. */
// An interface, which TypeScript names where a type alias of it is written out.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
export interface Quantity extends ReturnType<typeof buildQuantity> {}

/**
 * A unit as a student types it, `km/h` or `\frac{kg \cdot m}{s^2}`, in LaTeX that Compute Engine reads as a unit:
 * typed letters are variables to it, `km` the product of k and m, and only upright ones, `\mathrm{km}`, are units.
 */
function unitLatex(typed: string) {
  const commands: Record<string, string> = { '\\Omega': '\\mathrm{ohm}', '\\min': '\\mathrm{min}' }
  return typed
    .replace(/\\operatorname\{([^{}]*)\}/g, '\\mathrm{$1}')
    .replace(/\^\{?\\circ\}?\s*C|°C/g, '\\mathrm{degC}')
    .replace(/\\mathrm\{[^{}]*\}|\\[a-zA-Z]+|[a-zA-Z]+/g, (token) =>
      token.startsWith('\\') ? (commands[token] ?? token) : `\\mathrm{${token}}`,
    )
}

/**
 * A quantity in LaTeX, as a teacher writes it, `9.81\,\mathrm{m/s^2}`,
 * or as a quantity field gives it, `\placeholder[magnitude]{9.81}\,\placeholder[unit]{m/s^2}`.
 * It is saved as that LaTeX, which the field shows again.
 */
function quantityFromLatex(latex: string) {
  const { magnitude, unit } = extractPrompts(latex)
  let result: Quantity
  if (magnitude !== undefined || unit !== undefined) {
    if (!magnitude?.trim() || !unit?.trim()) throw new Error(`Incomplete quantity: ${latex}`)
    result = createQuantity(magnitude, unitLatex(unit))
  } else {
    const json = ce.parse(latex).json
    if (!isQuantityJson(json)) throw new Error(`Not a quantity: ${latex}`)
    result = createQuantity(
      typeof json[1] === 'number' ? String(json[1]) : { json: json[1] },
      json[2],
    )
  }
  return Object.assign(result, { toJSON: () => latex })
}

/**
 * A physical quantity, a magnitude with a unit,
 * written in LaTeX, `quantity('9.81\\,\\mathrm{m/s^2}')`, as a teacher writes it or a quantity field gives it,
 * or made from its magnitude and unit, `quantity('9.81', 'm/s^2')` or `quantity(['9.81', 'm/s^2'])`.
 * Units are written as Compute Engine reads them, such as `'m'`, `'km/h'` or `'N'`.
 * A quantity read from LaTeX is saved as that LaTeX, which the field shows again.
 *
 * @example
 * const speed = quantity('90', 'km/h')
 * speed.convert('m/s') // 25 m/s
 * await speed.isEqual(['25', 'm/s']) // true
 * await quantity('9.81', 'm/s^2').isEqual(['10', 'm/s^2'], { tolerance: 0.5 }) // true
 * await quantity('90\\,\\mathrm{km/h}').isEqual(['25', 'm/s']) // true
 */
export function quantity(value: string | QuantityLike): Quantity
export function quantity(magnitude: MathInput, unit: Unit): Quantity
export function quantity(...args: [string] | v.InferInput<typeof QuantityArgs>): Quantity {
  const [first] = args
  if (args.length === 1 && typeof first === 'string') return quantityFromLatex(first)
  return createQuantity(...args)
}
