import { type MathJsonExpression } from '@cortex-js/compute-engine'
import { expression } from './expression'
import { frenchIntervals } from './form'
import { MathInput, parseValid, readJson } from './input'
import { isMathJsonFunction } from './mathjson'
import symapi from './symapi'

/**
 * The MathJSON of a set: LaTeX is first read as French intervals,
 * as `[0, 10]` is otherwise a list.
 */
function readSetJson(input: MathInput) {
  const intervals = typeof input === 'string' ? frenchIntervals(input, parseValid) : undefined
  return intervals ?? readJson(input)
}

/**
 * A set, written in LaTeX, as `expr(…, 'set')` makes, with the operations of sets.
 *
 * @example
 * const solutions = expr('\\{-2, 2\\}', 'set')
 * await solutions.isEqual('\\{2, -2\\}') // true
 * await expr('\\{1\\}', 'set').isSubset('\\{1, 2\\}') // true
 */
export function set(input: MathInput) {
  const json = readSetJson(input)
  return {
    json,
    /**
     * The set in LaTeX, intervals in French notation, `]1, +\\infty[`.
     */
    latex: () => setLatex(json),
    /**
     * The intersection with another set, as a new set.
     */
    intersect: (other: MathInput) => set(['Intersect', json, readSetJson(other)]),
    /**
     * Whether the set is included in another.
     * SymAPI decides, hence the promise.
     */
    isSubset: async (other: MathInput) =>
      symapi.expr.subset({ expr1: json, expr2: readSetJson(other) }),
    /**
     * Whether the set has the same elements as another, in any order.
     * SymAPI decides, hence the promise.
     */
    isEqual: async (other: MathInput) =>
      symapi.expr.setEqual({ expr1: json, expr2: readSetJson(other) }),
  }
}

/** Intervals in French notation, which Compute Engine would write in English, `(1, \\infty)`. */
async function setLatex(json: MathJsonExpression): Promise<string> {
  if (!isMathJsonFunction(json)) return expression({ json }).latex()
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  if (head === 'Interval') {
    const bound = async (b: MathJsonExpression, infinite: string) => {
      const open = isMathJsonFunction(b) && b[0] === 'Open'
      const value = open ? (b as [string, MathJsonExpression])[1] : b
      const latex = await expression({ json: value }).latex()
      return {
        open: open || latex.includes('\\infty'),
        latex: latex === '\\infty' ? infinite : latex,
      }
    }
    const [a, b] = await Promise.all([bound(args[0]!, '+\\infty'), bound(args[1]!, '+\\infty')])
    return `${a.open ? ']' : '['}${a.latex} ; ${b.latex}${b.open ? '[' : ']'}`
  }
  if (head === 'Union') return (await Promise.all(args.map(setLatex))).join(' \\cup ')
  if (head === 'SetMinus') {
    const [a, b] = await Promise.all(args.map(setLatex))
    return `${a} \\setminus ${b}`
  }
  return expression({ json }).latex()
}
