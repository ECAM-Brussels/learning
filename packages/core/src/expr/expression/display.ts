import { PythonTarget } from '@cortex-js/compute-engine'
import stringify from 'safe-stable-stringify'
import type { Context } from '.'
import { hasInstructionOp, lineNode, node } from '.'
import { encrypt } from '../../crypto'
import { ce, parseValid } from '../input'
import { writeResult } from '../local'
import { isMathJsonFunction } from '../mathjson'
import symapi from '../symapi'
import { calculationSteps, expansionSteps } from '../written'

const python = new PythonTarget()

export function buildDisplay({ json, rawInput, display, evaluateLocally }: Context) {
  // The LaTeX or number as written; MathJSON otherwise, and for a symbol given as MathJSON
  // that would read back as LaTeX as something else, such as 'Pi', P times i.
  // A symbol such as 'x' reads back as itself, so it is saved as LaTeX: a field shows it as typed.
  const saved =
    typeof rawInput === 'number' ||
    (typeof rawInput === 'string' && (rawInput !== json || parseValid(rawInput) === json))
      ? rawInput
      : { json }

  function toPython(sympy?: false): string
  function toPython(sympy: true): Promise<string>
  function toPython(sympy: boolean): string | Promise<string>
  function toPython(sympy = false): string | Promise<string> {
    if (!sympy) return python.compile(ce.expr(json)).code
    return node(json)
      .apply()
      .then((e) => e.python())
  }

  return {
    /**
     * The expression's LaTeX, encrypted,
     * for an answer that must not be readable in the page's source:
     * see `Encrypted` and `decrypt`.
     */
    encrypt: async () => Promise.resolve(node(json).latex()).then(encrypt),
    /**
     * The expression in LaTeX, as `tex` displays it.
     * Operations still pending are carried out first,
     * which may ask SymAPI: the LaTeX is then a promise.
     *
     * @example
     * await expr('x^3').diff().latex() // '3x^2'
     * // In a page, `tex` does this for you:
     * {tex`(x^3)' = ${expr('x^3').diff()}`}
     */
    latex: () =>
      display?.() ??
      evaluateLocally()?.latex ??
      writeResult(json) ??
      symapi.expr.latex({ expr: json }),
    /**
     * The expression in Python, with NumPy for functions, as for `expect.matplotlib.plot`.
     * With `true`, operations still pending are carried out first, which may ask SymAPI: it is then a promise.
     *
     * @example
     * expr('\\sin(x) + x^2').python() // 'x ** 2 + np.sin(x)'
     * await expr('x^3').diff().python(true) // '3 * x ** 2'
     */
    python: toPython,
    /**
     * The lines of a calculation, from the expression as written to its value, as new expressions,
     * each displayed as it is written, so that a student can follow every step:
     * - by default, each line carries out the innermost operations of the previous one, those on numbers only;
     *   a fraction in lowest terms is a number, and symbols and what has no exact value are left as they are;
     * - after `expand`, the product as written, then for each factor in turn,
     *   its terms distributed, the products carried out, and like terms collected;
     * - after another operation still to be computed, such as `simplify`, only its result.
     *
     * @example
     * expr('(x - 2)(x + 3)').expand().steps()
     * // [(x - 2)(x + 3), x \cdot x + x \cdot 3 - 2 \cdot x - 2 \cdot 3, x^2 + 3x - 2x - 6, x^2 + x - 6]
     * expr('2x + 3').subs({ x: -1 }).steps() // [2 \cdot (-1) + 3, -2 + 3, 1]
     * expr('\\frac{4}{2} + 1').steps() // [\frac{4}{2} + 1, 2 + 1, 3]
     */
    steps: () => {
      if (isMathJsonFunction(json, 1, ['Expand'])) return expansionSteps(json[1], ce).map(lineNode)
      // Another operation still to be computed shows only its result, computed as usual.
      if (hasInstructionOp(json)) return [node(json)]
      return calculationSteps(json, ce).map(lineNode)
    },
    /**
     * The input LaTeX, or the MathJSON as text.
     */
    toString: () => (typeof saved === 'object' ? stringify(json) : String(saved)),
    /**
     * What is saved of the expression: its LaTeX when it was given as LaTeX.
     */
    toJSON: () => saved,
  }
}
