/** What a step saves, as the database keeps it, before its schema reads it: its data, and the student's answer. */
type SavedJSON = { data: Record<string, unknown>; state: Record<string, unknown> }

/**
 * Turns what one version of a step saved into what the next one saves.
 * It sees plain JSON, as the database keeps it, and must be pure:
 * a row is migrated each time it is read, never rewritten.
 * Marked `changesGrade`, it changes what is right, which a teacher then regrades (`Recorriger`).
 */
export type Migration =
  | ((saved: SavedJSON) => SavedJSON)
  | { migrate: (saved: SavedJSON) => SavedJSON; changesGrade: true }

/** A step's version: 1, and one more for each migration. */
export const currentVersion = (migrations: readonly Migration[] = []) => migrations.length + 1

/**
 * A saved row as the step's current version saves it: migrated from the version it records,
 * 1 for a row saved before versions were.
 * A row of a later version, saved by a newer page than the one reading it, is left as it is.
 */
export function migrateSaved<T extends { data: unknown; state: unknown; version?: number | null }>(
  migrations: readonly Migration[] = [],
  saved: T,
): Omit<T, 'data' | 'state' | 'version'> & { data: unknown; state: unknown; version: number } {
  const from = saved.version ?? 1
  let { data, state } = saved as SavedJSON
  for (const migration of migrations.slice(from - 1)) {
    ;({ data, state } =
      typeof migration === 'function'
        ? migration({ data, state })
        : migration.migrate({ data, state }))
  }
  return { ...saved, data, state, version: Math.max(from, currentVersion(migrations)) }
}

/** Whether a migration since `version` changes what is right. */
export const changesGradeSince = (migrations: readonly Migration[] = [], version = 1) =>
  migrations.slice(version - 1).some((migration) => typeof migration !== 'function')

/**
 * Whether a saved row is an answer to another exercise than the step reading it:
 * both are named, and differently. A row saved before names were is read as before.
 */
export const isAnotherStep = (saved: { stepName?: string | null }, name: string | undefined) =>
  !!saved.stepName && !!name && saved.stepName !== name
