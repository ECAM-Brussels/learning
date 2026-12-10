/** What `tex` accepts between `${` and `}`, kept apart from the component so that it loads without the renderer. */
import { expr } from './expr'

type MaybePromise<T> = T | Promise<T>

type Value =
  | undefined
  | null
  | string
  | number
  | { rawInput: string }
  | { json: Extract<Parameters<typeof expr>[0], { json: unknown }>['json'] }
  | { latex: () => MaybePromise<string> }

export type Substitution = Value | Promise<Value>

/**
 * The LaTeX of a value interpolated in `tex`; a value may be a promise, such as that of `expr(…).domain()`.
 * A promise only when it has to be: what is written at once doesn't wait for anything.
 */
export function latexOf(value: Substitution): MaybePromise<string | number> {
  if (value instanceof Promise) return value.then(latexOf)
  if (typeof value === 'number' || typeof value === 'string') return value
  if (!value) return ''
  if (typeof value === 'object' && 'rawInput' in value && typeof value.rawInput === 'string')
    return value.rawInput
  // Its own latex first: a set writes its intervals in French, a vector as a column.
  if (typeof value === 'object' && 'latex' in value && typeof value.latex === 'function')
    return value.latex()
  if (typeof value === 'object' && 'json' in value) return expr({ json: value.json }).latex()
  throw new Error(`tex can't write ${JSON.stringify(value)}`)
}
