import { Glob } from 'bun'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import stringify from 'safe-stable-stringify'

/**
 * Answers the steps' tests saved, which every step must still read and grade the same until the database is purged
 * (`saved.test.ts`): outside CI, each test run adds those it saves (`saved.setup.ts`).
 */
const savedFile = `${import.meta.dir}/saved-answers.json`

/**
 * An answer as the database keeps it, with the step that saved it, `module#export`, such as `MultipleChoice.tsx#MultipleChoice`,
 * and the step's version then, left out for version 1.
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

/** Every step of the package made by `createStep`, by its name in `SavedAnswer`. */
export async function findSteps() {
  const steps = new Map<string, unknown>()
  const files = new Glob('**/*.tsx').scanSync({ cwd: import.meta.dir })
  for (const file of files) {
    if (file.startsWith('node_modules/') || file.endsWith('.test.tsx')) continue
    const module = (await import(`${import.meta.dir}/${file}`)) as Record<string, unknown>
    for (const [name, value] of Object.entries(module)) {
      if (typeof value === 'function' && 'config' in value) steps.set(`${file}#${name}`, value)
    }
  }
  return steps
}
