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

/**
 * Refuses, in TypeScript, a name that a `.step` file reads from its module when the step's scope holds it too,
 * such as an imported `notation` and a data field `notation`: the expression reads the import, not the field.
 * The code `.step` files compile to calls it for each name of the module that a step reads,
 * giving `Scope`, the scope of the step or the fragment, which nothing could infer.
 */
export function checkModuleName<Scope>() {
  return <const Name extends string>(
    name: Name extends keyof Scope
      ? `'${Name}' names both a value of the step and one of the module, which the step reads: rename the module's`
      : Name,
  ) => name
}
