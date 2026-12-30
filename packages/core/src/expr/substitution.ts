/** What `tex` accepts between `${` and `}`, kept apart from the component so that it loads without the renderer. */
import type { MathJsonExpression } from '@cortex-js/compute-engine'
import { expr } from './expr'
import type { Notation } from './vector'

type MaybePromise<T> = T | Promise<T>

type Value =
  | undefined
  | null
  | string
  | number
  | { rawInput: string }
  | { json: MathJsonExpression }
  | { latex: (notation?: Notation) => MaybePromise<string> }

export type Substitution = Value | Promise<Value>

/**
 * The LaTeX of a value interpolated in `tex`; a value may be a promise, such as that of `expr(…).domain()`.
 * A value that writes itself is told the page's `notation`, as coordinates are.
 */
export async function writeLatex(promised: Substitution, notation?: Notation) {
  // A value that isn't a promise is read at once: one from a store can't be read after an `await`.
  // Steps hand out plain data, but a page may still interpolate a store's value.
  // Not `instanceof Promise`: while a page hydrates, Solid replaces the global `Promise` to trace async memos.
  const value = isPromise(promised) ? await promised : promised
  if (typeof value === 'string') return greekLetters.has(value) ? `\\${value}` : value
  if (typeof value === 'number') return value
  if (!value) return ''
  // A value that writes itself and is no expression, such as a chemical formula, whose `rawInput` is chemistry, not LaTeX.
  if (
    typeof value === 'object' &&
    !('json' in value) &&
    'latex' in value &&
    typeof value.latex === 'function'
  )
    return value.latex(notation)
  if (typeof value === 'object' && 'rawInput' in value && typeof value.rawInput === 'string')
    return value.rawInput
  // Its own latex first: a set writes its intervals in French, a vector as a column.
  if (typeof value === 'object' && 'latex' in value && typeof value.latex === 'function')
    return value.latex(notation)
  if (typeof value === 'object' && 'json' in value) return expr({ json: value.json }).latex()
  throw new Error(`tex can't write ${JSON.stringify(value)}`)
}

/**
 * The Greek letters LaTeX names, which a variable's name may be (`theta`):
 * written in a formula as the letter, as an expression of that variable writes it,
 * rather than as the word, so that `${variable}` reads as the variable wherever it is.
 */
const greekLetters = new Set([
  ...'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega'.split(
    ' ',
  ),
  ...'Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega'.split(' '),
])

function isPromise(value: Substitution): value is Promise<Value> {
  return typeof (value as { then?: unknown } | null | undefined)?.then === 'function'
}
