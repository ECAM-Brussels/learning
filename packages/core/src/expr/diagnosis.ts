/**
 * The frequent mistakes that an answer may come from, which `with { part } from diagnose(…)` reads in a `.step` file:
 * each that these data allow, by the `name` the file gives it, with whether the answer comes from it (`made`),
 * and the `data` that the coach's words read of it, such as the `part` of the function where it is.
 * A mistake that can be made at several places is there once for each.
 * When a mistake gives data of its own, a diagnosis is a list of either, `(Found<'sign', { part }> | Found<'factor', { factor }>)[]`.
 */
export type Diagnosis<Name extends string = string, Data = unknown> = Found<Name, Data>[]

export type Found<Name extends string = string, Data = unknown> = {
  name: Name
  made: boolean
  data: Data
}

type AnyFound = { name: string; made: boolean; data?: unknown }

/** The mistakes of a diagnosis that may have this name, which give its data. */
type Named<F extends AnyFound, Name> = F extends unknown
  ? Name extends F['name']
    ? F
    : never
  : never

/** The mistake of this name in a diagnosis: where the answer shows it, otherwise the first place it could be made. */
export function findMistake<F extends AnyFound, const Name extends F['name']>(
  diagnosis: readonly F[],
  name: Name,
) {
  const named = diagnosis.filter((mistake): mistake is Named<F, Name> => mistake.name === name)
  return named.find((mistake) => mistake.made) ?? named[0]
}

/** The fields that the data of some mistake have. */
type FieldOf<F extends AnyFound> = F extends { data: infer Data } ? keyof Data & string : never

/** Those of `Fields`, by the names they are read as, that `Data` has. */
type Picked<Data, Fields> = {
  -readonly [As in keyof Fields as Fields[As] extends keyof Data ? As : never]: Data[Fields[As] &
    keyof Data]
}

/**
 * The data of the mistake of this name, `with { part, factor: times } from diagnose(…)` in a `.step` file,
 * each of `fields` by the name it is read as, `{ part: 'part', times: 'factor' }`.
 * A field that only other mistakes give is left out of the type, so that reading it here is TypeScript's error;
 * one that no mistake gives is refused.
 */
export function pickData<
  F extends AnyFound,
  const Name extends F['name'],
  const Fields extends Record<string, FieldOf<F>>,
>(diagnosis: readonly F[], name: Name, fields: Fields) {
  const data = findMistake(diagnosis, name)?.data as Record<string, unknown> | undefined
  return Object.fromEntries(
    Object.entries(fields).map(([as, field]) => [as, data?.[field]]),
  ) as Picked<Named<F, Name>['data'], Fields>
}
