import type { Fragment } from './feedback'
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

/**
 * The names of a scope that a fragment or a shared case reads, from its type:
 * a fragment's `Scope`, and the first parameter of each function a case holds (`when`, `tell`, `steps`…).
 */
export type ReadNames<T> =
  T extends Fragment<infer Scope>
    ? keyof Scope
    : T extends readonly (infer Each)[]
      ? ReadNames<Each>
      : T extends (scope: infer Scope, ...rest: never[]) => unknown
        ? Scope extends object
          ? keyof Scope
          : never
        : T extends object
          ? { [K in keyof T]-?: ReadNames<T[K]> }[keyof T]
          : never

/**
 * Refuses, in TypeScript, a value of a `.step` file that nothing reads:
 * the file itself doesn't, so one of `readers`, the fragments and shared cases it uses, must.
 * The code `.step` files compile to calls it in a function never called, for its types only.
 */
export function checkRead<const Readers extends readonly unknown[]>(_readers: Readers) {
  return <const Name extends string>(
    name: Name extends ReadNames<Readers[number]>
      ? Name
      : `'${Name}' is read by nothing: neither this file nor what it uses reads it`,
  ) => name
}

/** What a case's `values` gives, or nothing for a case without them. */
type CaseValues<Case> = Case extends { values: (scope: never) => infer V } ? V : object

/**
 * The names a `.step` file says a shared case gives, `with part from diagnosis`, checked against its `values`:
 * reading a name it doesn't give is TypeScript's own error, and one it gives is refused when the file leaves it out,
 * so that the file says where each name its texts read comes from.
 */
type CheckGiven<Values, Given> = [Exclude<keyof Values & string, keyof Given>] extends [never]
  ? unknown
  : `The helper also gives ${Exclude<keyof Values & string, keyof Given>}: name it before \`from\`, \`with … from\``

/**
 * The values a case shared by several steps adds to its scope, such as where the mistake is,
 * which `with part from helper` in a `.step` file names and reads as its own: `{}` for a case without them.
 * `given` picks them by name, `(values) => ({ part: values.part })`, so that the editor gives each name's type where the file writes it.
 * The code `.step` files compile to gives them to the case's texts and its steps (`withValues`).
 */
export function caseValues<Case extends object, Given extends object>(
  shared: Case,
  scope: Case extends { values: (scope: infer Scope) => unknown } ? Scope : unknown,
  given: (values: CaseValues<Case>) => Given & CheckGiven<CaseValues<Case>, Given>,
): Given {
  const values = (shared as { values?: (scope: unknown) => unknown }).values
  return given((values ? values(scope) : {}) as CaseValues<Case>)
}

/**
 * Refuses, in TypeScript, the name a `.step` file gives a step's data or a fragment's scope (`data PythagorasData as triangle`)
 * when the scope holds a field, an input or a value of that name, which the name would hide.
 */
export function checkAlias<Scope>() {
  return <const Name extends string>(
    name: Name extends keyof Scope
      ? `'${Name}' is a field, an input or a value of the step: give its data another name`
      : Name,
  ) => name
}

/**
 * The branch a helper shared by several steps makes for a frequent mistake, `with diagnosis` and `mistake quotient-sign` below it:
 * a function of the branch's name, called with it, as `diagnosis('quotient-sign')`,
 * or a branch written whole, as `distanceMistakes.rootForgotten`.
 */
export function branchFrom<Helper extends object>(
  helper: Helper,
  name: Helper extends (name: infer Name) => unknown ? Name : string,
): Helper extends (name: never) => infer Branch ? Branch : Helper {
  return (
    typeof helper === 'function' ? (helper as (name: unknown) => unknown)(name) : helper
  ) as never
}
