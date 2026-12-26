import { expr, type Expression } from '@learning/core'
import * as v from 'valibot'
import { known } from './RightTriangle'
import { angleTriangleEntries, completeAngle, ratios } from './TrigonometricRatios'

/**
 * The data of `RightTriangleAngle`: two sides, the angle and the unit,
 * then, filled in once, the third side, the ratio the known sides give and the vertex of the other acute angle,
 * as for the steps of `TrigonometricRatios`.
 */
export const RightTriangleAngleData = v.pipe(
  v.object({
    ...angleTriangleEntries,
    /** The unit of the answer, degrees by default. */
    unit: v.optional(v.picklist(['degrees', 'radians']), 'degrees'),
    /** How many decimals a rounded answer has, 1 by default. */
    decimals: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 1),
    /** Whether the answer must be exact, such as `30` or `\arctan(\frac{4}{3})`, rather than rounded. */
    exact: v.optional(v.boolean(), false),
  }),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeAngle(value)
    if (typeof triangle !== 'string') return triangle
    addIssue({ message: `${triangle} of RightTriangleAngle` })
    return NEVER
  }),
)

export type Data = v.InferOutput<typeof RightTriangleAngleData>

/** The data, with the angle asked: in radians, and as expected, in the unit asked. */
export type Question = Data & { radians: Expression<'output'>; expected: Expression<'output'> }

/** The angle in the unit asked, from its measure in radians. */
const inUnit = (data: Data, radians: Expression<'output'>) =>
  data.unit === 'degrees' ? radians.toDegrees() : radians

/** The angle asked in radians: the inverse of its ratio, at the ratio of the two sides known. */
export const computeRadians = (data: Data) =>
  expr(`${data.ratio.inverse}\\left(\\frac{${data.ratio.num}}{${data.ratio.den}}\\right)`).subs(
    known(data),
  )

/** A right angle in `unit`, 90 or `\frac{\pi}{2}`. */
export const rightAngle = (unit: Data['unit']) =>
  expr(unit === 'degrees' ? '90' : '\\frac{\\pi}{2}')

/** The angles a student finds who takes the opposite side for the adjacent one: the ratio upside down. */
export const findSwappedSidesAngles = (data: Data) =>
  angleFrom(data, data.ratio.inverse, data.ratio.den, data.ratio.num)

/** `value` rounded to `decimals` decimals. */
export const roundTo = (value: Expression<'output'>, decimals: number) => expr(value.N(decimals))

/** The angle whose ratio `inverse` gives `num / den`, none when a sine or cosine is above 1. */
export const angleFrom = (data: Data, inverse: string, num: string, den: string) => {
  const ratio = expr(`\\frac{${num}}{${den}}`).subs(known(data))
  return inverse !== '\\arctan' && !(Math.abs(ratio.N()) <= 1)
    ? []
    : [inUnit(data, expr(`${inverse}\\left(x\\right)`).subs({ x: ratio }))]
}

/** How close an answer must be to count, from the decimals asked. */
const errorFor = (data: Data) => 10 ** -data.decimals

/** To how many decimals, fewer than asked, the answer rounds the angle, written with zeros or not: 53,0 for 53. */
export async function findRounding({
  attempt,
  ...data
}: Question & { attempt: Expression<'output'> }) {
  for (let k = 0; k < (data.exact ? 0 : data.decimals); k++)
    if (
      Math.abs(attempt.N() - data.expected.N(k)) < 1e-9 ||
      (await attempt.isRoundingOf(data.expected, k))
    )
      return k
  return null
}

/** Whether the answer is the angle rounded to fewer decimals than asked. */
export const isRoundedToFewer = async (data: Question & { attempt: Expression<'output'> }) =>
  (await findRounding(data)) !== null

/** Whether the answer comes from the ratio rounded before taking its inverse. */
export const isFromRoundedRatio = async (data: Question & { attempt: Expression<'output'> }) =>
  (await findRatioRounding(data, data.attempt)) !== undefined

/**
 * Whether the angle comes from its ratio rounded first, to 0, 1 or 2 decimals, then its inverse taken:
 * the number of decimals the ratio was rounded to, if so.
 */
export async function findRatioRounding(data: Question, answer: Expression<'output'>) {
  const error = errorFor(data)
  const value = data.ratio.value.N()
  for (const k of [0, 1, 2]) {
    const ratio = Math.round(value * 10 ** k) / 10 ** k
    if (ratio === value || (data.ratio.fn !== '\\tan' && Math.abs(ratio) > 1)) continue
    const radians = expr(`${data.ratio.inverse}\\left(x\\right)`).subs({ x: expr(ratio) })
    const angle = data.unit === 'degrees' ? radians.toDegrees() : radians
    if (!(await angle.isEqual(data.expected, error)) && (await answer.isEqual(angle, error)))
      return k
  }
}

/** The angles that the other ratios than the right one give from the two sides known, either way up. */
export const findOtherRatioAngles = (data: Data) =>
  Object.values(ratios)
    .filter((ratio) => ratio.fn !== data.ratio.fn)
    .flatMap((ratio) => [
      ...angleFrom(data, ratio.inverse, data.ratio.num, data.ratio.den),
      ...angleFrom(data, ratio.inverse, data.ratio.den, data.ratio.num),
    ])

/** How to round to `decimals` decimals, in words. */
export const describeRoundingRule = (decimals: number) =>
  decimals === 0
    ? "prendre l'entier le plus proche"
    : `garder ${decimals === 1 ? 'un chiffre' : `${decimals} chiffres`} après la virgule, en regardant le suivant`
