/**
 * The tracks of the program of the Fédération Wallonie-Bruxelles, the same in every school:
 * a year of secondary school, then from the fourth year its number of maths periods a week (`S6M4`).
 */
export const tracks = [
  'S1',
  'S2',
  'S3',
  'S4M2',
  'S4M4',
  'S4M6',
  'S5M2',
  'S5M4',
  'S5M6',
  'S6M2',
  'S6M4',
  'S6M6',
] as const

export type Track = (typeof tracks)[number]

export type SkillDefinition = {
  /** What students and teachers read, in French. */
  label: string
  /**
   * The skills to acquire first, by id, from any domain.
   * Drawn at the finest level where it holds: a collapsed view moves it to the ancestors it shows.
   */
  requires?: readonly string[]
  /** The tracks whose program includes it; its children inherit them unless they give their own. */
  tracks?: readonly Track[]
  /** Its subgraph: the skills it is made of, or its special cases, each with a single parent. */
  children?: SkillTree
}

/**
 * Skills by id.
 * An id is saved with every answer: never change it.
 * It is the key, not built from where the skill sits, so that moving a skill under another parent keeps it.
 */
export type SkillTree = Readonly<Record<string, SkillDefinition>>

/** Keeps the ids as literal types, from which `SkillId` is built. */
export function defineSkills<const T extends SkillTree>(tree: T): T {
  return tree
}

export type IdsOf<T> = {
  [K in keyof T & string]: K | (T[K] extends { children: infer C } ? IdsOf<C> : never)
}[keyof T & string]

export type RequiresOf<T> = {
  [K in keyof T]:
    | (T[K] extends { requires: readonly (infer R)[] } ? R : never)
    | (T[K] extends { children: infer C } ? RequiresOf<C> : never)
}[keyof T]
