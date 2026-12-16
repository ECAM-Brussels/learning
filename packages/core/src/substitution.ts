/** What `tex` accepts between `${` and `}`, kept apart from the component so that it loads without the renderer. */
import { expr, type Notation } from './expr'

type MaybePromise<T> = T | Promise<T>

type Value =
  | undefined
  | null
  | string
  | number
  | { rawInput: string }
  | { json: Extract<Parameters<typeof expr>[0], { json: unknown }>['json'] }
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
  if (typeof value === 'number' || typeof value === 'string') return value
  if (!value) return ''
  // A symbol built from MathJSON has its name as raw input, `theta`, which isn't its LaTeX.
  if (
    typeof value === 'object' &&
    'rawInput' in value &&
    typeof value.rawInput === 'string' &&
    !('json' in value && value.json === value.rawInput)
  )
    return value.rawInput
  // Its own latex first: a set writes its intervals in French, a vector as a column.
  if (typeof value === 'object' && 'latex' in value && typeof value.latex === 'function')
    return value.latex(notation)
  if (typeof value === 'object' && 'json' in value) return expr({ json: value.json }).latex()
  throw new Error(`tex can't write ${JSON.stringify(value)}`)
}

function isPromise(value: Substitution): value is Promise<Value> {
  return typeof (value as { then?: unknown } | null | undefined)?.then === 'function'
}
