/**
 * The frequent mistakes that an answer may come from, which `with part from diagnosis` reads in a `.step` file:
 * each that these data allow, by the `name` the file gives it, with whether the answer comes from it (`made`),
 * and what the coach's words read of it, such as the `part` of the function where it is.
 * A mistake that can be made at several places is there once for each.
 */
export type Diagnosis<Name extends string = string, Values extends object = object> = ({
  name: Name
  made: boolean
} & Values)[]

/** The mistake of this name in a diagnosis: where the answer shows it, otherwise the first place it could be made. */
export function findMistake<Found extends { name: string; made: boolean }>(
  diagnosis: readonly Found[],
  name: Found['name'],
): Found | undefined {
  const named = diagnosis.filter((mistake) => mistake.name === name)
  return named.find((mistake) => mistake.made) ?? named[0]
}
