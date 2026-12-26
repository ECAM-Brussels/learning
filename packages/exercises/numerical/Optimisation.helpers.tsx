import type { Expression } from '@learning/core'

/** Whether the value the code gives is a number where `f′` is within `error` of 0. */
export const stopsWithin = (f: Expression<'output'>, error: Expression<'output'>) => (x: string) =>
  /^\s*-?\d+(\.\d*)?(e[-+]?\d+)?\s*$/i.test(x) &&
  f
    .diff('x', x.trim())
    .abs()
    .leq(error)
    .then((ok) => ok === true)

/** Whether the value the code gives is no number, as when a sequence goes away from the minimum. */
export const diverges = (x: string) => /nan|inf/i.test(x)
