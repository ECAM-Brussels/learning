import { isNumber, type MathJsonExpression, N } from '@cortex-js/compute-engine'
import { round } from 'es-toolkit'
import type { Context } from '.'
import { expression, node } from '.'
import { ce, MathInput, readJson } from '../input'
import { isMathJsonFunction } from '../mathjson'
import symapi from '../symapi'

/**
 * Compute Engine evaluates Mod with the sign of the dividend (-7 mod 3 = -1),
 * while sympy floors (-7 mod 3 = 2). Rewrite Mod as a - b floor(a / b) before
 * evaluating so both sides agree on the floored convention.
 */
function floorMod(json: MathJsonExpression): MathJsonExpression {
  if (!isMathJsonFunction(json)) return json
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  const mapped = args.map(floorMod)
  if (head === 'Mod' && mapped.length === 2) {
    const [a, b] = mapped as [MathJsonExpression, MathJsonExpression]
    return ['Subtract', a, ['Multiply', b, ['Floor', ['Divide', a, b]]]]
  }
  return [head, ...mapped] as MathJsonExpression
}

export function buildArithmetic({ json, evaluateLocally }: Context) {
  return {
    /**
     * The absolute value, as a new expression:
     * for a complex number, its modulus.
     * It is displayed as written, `|-3|`: compare it, or get its value with `N`.
     *
     * @example
     * expr('-3').abs().N() // 3
     * await expr('3 + 4i').abs().isEqual(5) // true
     */
    abs: () => node(['Abs', json]),
    /**
     * The argument of a complex number, in radians, as a new expression.
     * It is displayed as written, `arg(i)`: compare it to get its value.
     *
     * @example
     * await expr('i').arg().isEqual('\\frac{\\pi}{2}') // true
     */
    arg: () => node(['Argument', json]),
    /**
     * Carries out the operations still pending, such as `diff` or `integrate`,
     * and gives the result as a new expression.
     * Operations are otherwise only described,
     * and carried out when the expression is displayed or compared:
     * `apply` is for what needs the result itself, such as `hasSymbol`.
     *
     * @example
     * const derivative = await expr('x^3').diff().apply() // 3x^2
     */
    apply: async () => {
      const local = evaluateLocally()
      if (local) return expression(local.latex)
      const { latex, json: result } = await symapi.expr.apply({ expr: json })
      // The LaTeX stays the input, as tex displays it; the MathJSON spares parsing it again.
      return expression(result === null ? latex : { rawInput: latex, json: result })
    },
    /**
     * The complex conjugate, as a new expression.
     * It is displayed as written: compare it to use it.
     *
     * @example
     * await expr('3 + 2i').conj().isEqual('3 - 2i') // true
     */
    conj: () => node(['Conjugate', json]),
    /**
     * The quotient by `other`, as a new expression.
     *
     * @example
     * expr('6x^2 + 4x').divide('2x').expand() // 3x + 2
     */
    divide: (other: MathInput) => node(['Divide', json, readJson(other)]),
    /**
     * The expression evaluated by Compute Engine, in the browser, without asking SymAPI:
     * a Compute Engine expression, for what the operations here don't cover.
     * For a number, `N` is simpler.
     */
    evaluate: () => ce.expr(floorMod(json)).evaluate(),
    /**
     * The imaginary part of a complex number, as a new expression.
     * It is displayed as written: compare it, or get its value with `N`.
     *
     * @example
     * expr('3 + 2i').imaginary().N() // 2
     */
    imaginary: () => node(['Imaginary', json]),
    /**
     * The remainder of the division by `other`, of the sign of `other` as Python's `%`, as a new expression.
     * It is displayed as written: compare it, or get its value with `N`.
     *
     * @example
     * expr('-7').mod(3).N() // 2
     */
    mod: (other: MathInput) => node(['Mod', json, readJson(other)]),
    /**
     * The product with `other`, as a new expression.
     *
     * @example
     * expr('x + 1').multiply('x') // (x + 1)x
     */
    multiply: (other: MathInput) => node(['Multiply', json, readJson(other)]),
    /**
     * The opposite, as a new expression.
     *
     * @example
     * expr('\\sqrt{2}').negate() // -\\sqrt{2}
     */
    negate: () => node(['Negate', json]),
    /**
     * The expression raised to a power, as a new expression.
     *
     * @example
     * expr('x + 1').pow(2) // (x + 1)^2
     */
    pow: (exponent: MathInput) => node(['Power', json, readJson(exponent)]),
    /**
     * The angle in degrees, as a new expression, the expression being one in radians, exactly:
     * `\\frac{\\pi}{6}` gives 30, and `\\arctan(\\frac{4}{3})` stays exact.
     *
     * @example
     * expr('\\frac{\\pi}{6}').toDegrees() // 30
     */
    toDegrees: () => node(['Multiply', json, ['Divide', 180, 'Pi']]),
    /**
     * The angle in radians, as a new expression, the expression being one in degrees, exactly.
     *
     * @example
     * expr('30').toRadians() // \\frac{\\pi}{6}
     */
    toRadians: () => node(['Multiply', json, ['Divide', 'Pi', 180]]),
    /**
     * The value as a JavaScript number, computed in the browser:
     * `NaN` for an expression that is not a real number, such as one with a symbol.
     * With `precision`, rounded to that many decimals.
     *
     * @example
     * expr('\\sqrt{2}').N() // 1.4142135623730951
     * expr('\\sqrt{2}').N(3) // 1.414
     */
    N: (precision?: number) => {
      // `Number(boxed)` silently returns 0 for anything that isn't a real
      // literal (symbols, complex numbers, ComplexInfinity, ...), so read
      // the real/imaginary parts explicitly and return NaN instead.
      const n = N(node(json).evaluate())
      const result = isNumber(n) && n.im === 0 ? n.re : Number.NaN
      return precision === undefined ? result : round(result, precision)
    },
    /**
     * The real part of a complex number, as a new expression.
     * It is displayed as written: compare it, or get its value with `N`.
     *
     * @example
     * expr('3 + 2i').real().N() // 3
     */
    real: () => node(['Real', json]),
    /**
     * The square root, as a new expression, written `\\sqrt{…}`.
     * For the polynomial a polynomial is the square of, see `findSquareRoot`.
     *
     * @example
     * await expr('3^2 + 4^2').sqrt().isEqual(5) // true
     */
    sqrt: () => node(['Sqrt', json]),
    /**
     * The difference with `other`, as a new expression.
     *
     * @example
     * expr('x^2').subtract('1') // x^2 - 1
     */
    subtract: (other: MathInput) => node(['Subtract', json, readJson(other)]),
    /**
     * The sum with `other`, as a new expression.
     *
     * @example
     * expr('x^2').add('1') // x^2 + 1
     */
    add: (other: MathInput) => node(['Add', json, readJson(other)]),
  }
}
