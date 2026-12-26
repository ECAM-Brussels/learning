/** An object type with its intersections merged, as an editor shows it. */
type Simplify<T> = { [K in keyof T]: T[K] } & {}

/**
 * Several objects read as one, the first that holds a name giving it: a step's data, inputs and values side by side,
 * as the code that `.step` files compile to reads them.
 * Each is read when used, so that Solid tracks what a prompt reads.
 */
export function flatScope<A extends object, B extends object, C extends object = object>(
  a: A,
  b: B,
  c?: C,
): Simplify<A & B & C> {
  const parts: object[] = [a, b, c ?? {}]
  return new Proxy(
    {},
    {
      get: (_, key) => {
        for (const part of parts)
          if (key in part) return (part as Record<PropertyKey, unknown>)[key]
        return undefined
      },
      has: (_, key) => parts.some((part) => key in part),
    },
  ) as Simplify<A & B & C>
}
