import { type MathJsonExpression } from '@cortex-js/compute-engine'
import { mapValues } from 'es-toolkit'
import stringify from 'safe-stable-stringify'
import type { Context } from '.'
import { build, expression, node } from '.'
import { fractionParts } from '../form'
import { ce, MathInput, readJson } from '../input'
import { isMathJsonFunction } from '../mathjson'
import symapi from '../symapi'
import { writtenLatex } from '../written'

/** The factors of a product as written in MathJSON, parentheses, signs and exponents left out. */
function writtenFactors(json: MathJsonExpression): MathJsonExpression[] {
  if (!isMathJsonFunction(json)) return [json]
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  if (head === 'Multiply' || head === 'InvisibleOperator') return args.flatMap(writtenFactors)
  if (head === 'Delimiter' || head === 'Negate' || head === 'Power') return writtenFactors(args[0]!)
  return [json]
}

const relations = new Set(['Equal', 'NotEqual', 'Less', 'LessEqual', 'Greater', 'GreaterEqual'])

export function buildParts({ json, written }: Context) {
  const side = (index: 1 | 2) => {
    if (!isMathJsonFunction(json, 2, [...relations]))
      throw new Error(`Only equations and inequalities have sides: ${stringify(json)}`)
    return node(json[index])
  }

  return {
    /**
     * The expression as it is written, bracketed if it is a sum, to write it as a factor of a product:
     * `\\left(x - 2\\right)` for `x - 2`, but `2x` for `2x`.
     *
     * @example
     * {tex`${polynomial} = ${factor.asFactor()} \\cdot (x - 3)`}
     */
    asFactor: () => {
      const inner = written ?? writtenLatex(json, ce)
      const sum = isMathJsonFunction(json) && ['Add', 'Subtract'].includes(json[0])
      // Not the typed LaTeX, which `tex` would write as it is, without the brackets.
      return build({ rawInput: json, json }, () => (sum ? `\\left(${inner}\\right)` : inner))
    },
    /**
     * The expression displayed as its MathJSON is written, rather than as Compute Engine would put it:
     * a part of a function, `['Divide', 1, ['Multiply', 'x', ['Add', 'x', 1]]]`,
     * is `\\frac{1}{x(x+1)}`, not `(x(x+1))^{-1}`.
     */
    asWritten: () => build({ rawInput: json, json }, () => written ?? writtenLatex(json, ce)),
    /**
     * The operands of the outermost operation, which `func` names, in MathJSON:
     * for `x + 2y`, `x` and `2y`.
     * It throws for a number or a symbol, which have none.
     *
     * @example
     * expr('x + 2y').args() // ['x', ['InvisibleOperator', 2, 'y']]
     */
    args: () => {
      if (!isMathJsonFunction(json)) throw new Error(`Only arrays have the property args`)
      return json.slice(1) as MathInput[]
    },
    /**
     * How many times a symbol appears in the expression, as it is written.
     *
     * @example
     * expr('x^2 + 3x').count('x') // 2
     */
    count: (symbol: string) => {
      function _count(json: MathJsonExpression): number {
        if (json === symbol) return 1
        if (!isMathJsonFunction(json)) return 0
        const [_func, ...args] = json
        return args.reduce<number>((sum, arg) => sum + _count(arg), 0)
      }
      return _count(json)
    },
    /**
     * The denominator, as written, as a new expression: 1 if the expression is not a fraction.
     * Simplify first, with `simplify().apply()`, for that of the reduced fraction.
     *
     * @example
     * expr('\\frac{6}{8}').denominator() // 8
     * (await expr('\\frac{6}{8}').simplify().apply()).denominator() // 4
     */
    denominator: () => node(fractionParts(json)[1]),
    /**
     * The factors of a product as it is written, without their parentheses, signs and exponents:
     * an expression that isn't a product is its own only factor.
     *
     * @example
     * expr('2(x^2 - 4)').factors() // [2, x^2 - 4]
     * expr('-(x - 1)^2 (x + 2)').factors() // [x - 1, x + 2]
     */
    factors: () => writtenFactors(json).map(node),
    /**
     * Whether the expression contains a symbol, such as `x` or `C`,
     * as it is written: call `apply` first for an operation still pending.
     * Constants such as π, e and i are not symbols.
     *
     * @example
     * expr('2\\pi').hasSymbol() // false
     * expr('x^2 + C').hasSymbol() // true
     * expr('2 + 3').hasSymbol() // false
     * // Whether an antiderivative has its constant:
     * (await attempt.subtract(expected).simplify().apply()).hasSymbol()
     */
    hasSymbol: () => ce.expr(json, { form: 'raw' }).unknowns.length > 0,
    /**
     * The name of the outermost operation, in MathJSON, such as `'Add'`, `'Multiply'` or `'Power'`.
     * It throws for a number or a symbol.
     *
     * @example
     * expr('x + 1').func() // 'Add'
     */
    func: () => {
      if (!isMathJsonFunction(json)) throw new Error(`Only arrays have the property func`)
      return json[0]
    },
    /**
     * Whether the expression is a single symbol, such as `x`.
     *
     * @example
     * expr('x').isSymbol() // true
     * expr('2x').isSymbol() // false
     */
    isSymbol: () => typeof json === 'string',
    /**
     * The left side of an equation or an inequality, as a new expression.
     *
     * @example
     * expr('2x + 1 = 5').lhs() // 2x + 1
     */
    lhs: () => side(1),
    /**
     * The values of the pattern's symbols that make it equal to the expression, both expanded,
     * or `null` if there are none: polynomials with rational coefficients,
     * so `x^2 + 9` and `x^2 - 2` are no difference of squares.
     * Each symbol must appear alone in a term of the expanded pattern, as in the remarkable identities;
     * a pattern such as `a x^2 + b x + c` is refused.
     * The values are found among the roots of the expanded expression's terms,
     * so `(x + 1)^2 - 4`, whose expansion is `x^2 + 2x - 3`, matches no `a^2 - b^2`.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('4x^2 - 9').match('a^2 - b^2') // { a: 2x, b: 3 }
     * await expr('x^2 - 6x + 9').match('a^2 + 2ab + b^2') // { a: x, b: -3 }
     * await expr('x^2 + 9').match('a^2 - b^2') // null
     */
    match: async (pattern: MathInput) => {
      const values = await symapi.expr.match({ expr1: json, expr2: readJson(pattern) })
      return values && mapValues(values, (value) => node(value))
    },
    /**
     * The numerator, as written, as a new expression: the expression itself if it is not a fraction.
     * Simplify first, with `simplify().apply()`, for that of the reduced fraction.
     *
     * @example
     * expr('\\frac{6}{8}').numerator() // 6
     */
    numerator: () => node(fractionParts(json)[0]),
    /**
     * The right side of an equation or an inequality, as a new expression.
     *
     * @example
     * expr('2x + 1 = 5').rhs() // 5
     */
    rhs: () => side(2),
    /**
     * The terms of the expanded expression, of highest degree first.
     * SymAPI expands it, hence the promise.
     *
     * @example
     * await expr('2x(3x + 2)').terms() // [6x^2, 4x]
     * await expr('5').terms() // [5]
     */
    terms: async () => (await symapi.expr.terms({ expr: json })).map((term) => node(term)),
    /**
     * The greatest common divisor of the terms of the expanded expression, with a positive sign:
     * what can be taken out of every term, symbols included.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('6x^2 + 4x').termsGcd() // 2x
     * await expr('ax^2 + ax').termsGcd() // ax
     * await expr('x^2 - 5x + 6').termsGcd() // 1
     */
    termsGcd: async () => expression({ json: await symapi.expr.termsGcd({ expr: json }) }),
    /**
     * The symbols that are neither constants nor functions, such as `x` and `a` in `ax^2 + \\pi`.
     *
     * @example
     * expr('ax^2 + \\pi').unknowns() // ['a', 'x']
     */
    unknowns: () => [...ce.expr(json, { form: 'raw' }).unknowns],
    /**
     * The variable of the expression: the one given, or else its only unknown;
     * `undefined` when it has several, which only its author can choose between, or none.
     *
     * @example
     * expr('x^2 - 1').variable() // 'x'
     * expr('x^2 - a').variable() // undefined
     * expr('x^2 - a').variable('x') // 'x'
     */
    variable: (given?: string) => {
      const unknowns = ce.expr(json, { form: 'raw' }).unknowns
      return given ?? (unknowns.length === 1 ? unknowns[0] : undefined)
    },
  }
}
