import { Glob } from 'bun'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import stringify from 'safe-stable-stringify'

/**
 * Answers the steps' tests saved, which every step must still read and grade the same until the database is purged
 * (`saved.test.ts`): outside CI, each test run adds those it saves (`saved.setup.ts`).
 */
const savedFile = `${import.meta.dir}/saved-answers.json`

/**
 * An answer as the database keeps it, with the `name` of the step that saved it, such as `math/algebra/Factor`,
 * which moving the step to another file doesn't change, and the step's version then, left out for version 1.
 */
export type SavedAnswer = {
  step: string
  version?: number
  data: unknown
  state: unknown
  correct: boolean | null
}

export const readSaved = () =>
  existsSync(savedFile) ? (JSON.parse(readFileSync(savedFile, 'utf8')) as SavedAnswer[]) : []

export const keyOf = (answer: SavedAnswer) =>
  stringify({
    step: answer.step,
    version: answer.version,
    data: answer.data,
    state: answer.state,
  }) ?? ''

export function writeSaved(answers: SavedAnswer[]) {
  const sorted = answers.toSorted((a, b) => keyOf(a).localeCompare(keyOf(b)))
  writeFileSync(savedFile, JSON.stringify(sorted, null, 2) + '\n')
}

/** Every step of the package made by `createStep`, by its `name`, or else `module#export`, as `SavedAnswer` names it. */
export async function findSteps() {
  const steps = new Map<string, unknown>()
  // A `.step` file's steps load from it, never from the `.step.tsx` an editor reads beside it, which git ignores.
  const files = new Glob('**/*.{tsx,step}').scanSync({ cwd: import.meta.dir })
  for (const file of files) {
    if (file.startsWith('node_modules/') || /\.(test|step)\.tsx$/.test(file)) continue
    const module = (await import(`${import.meta.dir}/${file}`)) as Record<string, unknown>
    for (const [name, value] of Object.entries(module)) {
      if (typeof value !== 'function' || !('config' in value)) continue
      const config = value.config as { name?: string }
      steps.set(config.name ?? `${file}#${name}`, value)
    }
  }
  return steps
}
