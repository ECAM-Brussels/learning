import { mapValues } from 'es-toolkit'
import type { Context } from '.'
import { expression, node } from '.'
import { MathInput } from '../input'
import {
  computeDimension,
  diagnoseNumber,
  type NumericIssue,
  type NumericTolerance,
  sameDimension,
} from '../physics'
import { createQuantity, describeDimension, Unit, unitDimension } from '../quantity'

export function buildDimension({ json }: Context) {
  return {
    /**
     * The dimension of the expression, given the unit of each of its symbols, or `1` for none,
     * with what makes no sense physically:
     * a length plus a time, the sine of a mass, a symbol that isn't in the problem…
     * The dimension is `undefined` when there is such an issue.
     * `\\Delta x` has the dimension of `x`.
     *
     * @example
     * expr('\\sqrt{2gh}').dimension({ g: 'm/s^2', h: 'm' }).dimension?.latex() // \\mathrm{m/s}
     * expr('v + t').dimension({ v: 'm/s', t: 's' }).issues // [{ code: 'sum', … }]
     */
    dimension: (symbols: Readonly<Record<string, Unit>>) => {
      const { dimension, issues } = computeDimension(json, mapValues(symbols, unitDimension))
      return { dimension: dimension && describeDimension(dimension), issues }
    },
    /**
     * Whether the expression measures what `unit` measures, given the units of its symbols:
     * `\\sqrt{2gh}` is a speed, with `g` in m/s² and `h` in m.
     *
     * @example
     * expr('\\frac{1}{2}mv^2').hasDimension('J', { m: 'kg', v: 'm/s' }) // true
     */
    hasDimension: (unit: Unit, symbols: Readonly<Record<string, Unit>>) => {
      const { dimension } = computeDimension(json, mapValues(symbols, unitDimension))
      return dimension !== undefined && sameDimension(dimension, unitDimension(unit))
    },
    /**
     * Which usual mistake turns the expected number into this one:
     * a sign, a power of ten, a factor 2 or π, a square, degrees for radians,
     * or one of the exercise's `suspects`, the answers known wrong reasonings give.
     * `undefined` when they agree within the tolerance, absolute or a percentage, 1 % by default.
     *
     * @example
     * expr('-4.9').diagnose('4.9') // { code: 'sign' }
     * expr('9.8').diagnose('19.6', { suspects: { 'no-square': '9.8' } }) // { code: 'suspect', name: 'no-square' }
     */
    diagnose: <const Suspect extends string = never>(
      expected: MathInput,
      options: {
        tolerance?: NumericTolerance
        suspects?: Readonly<Record<Suspect, MathInput>>
      } = {},
    ): NumericIssue<Suspect> | undefined => {
      const written = node(json).N()
      const value = expression(expected).N()
      if (typeof written !== 'number' || typeof value !== 'number') return { code: 'unknown' }
      return diagnoseNumber(written, value, {
        tolerance: options.tolerance,
        suspects:
          options.suspects && mapValues(options.suspects, (suspect) => expression(suspect).N()),
      })
    },
    /**
     * A quantity: the expression as a magnitude in `unit`, as `expr(…, unit)` does.
     *
     * @example
     * expr('3').unit('m').convert('cm') // 300 cm
     */
    unit: (unit: Unit) => createQuantity({ json }, unit),
  }
}
