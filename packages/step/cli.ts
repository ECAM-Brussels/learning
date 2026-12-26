// Compiles `.step` files to the `.step.tsx` beside each: every file of the repository (`bun run steps`),
// or those named after the options. `--check` writes nothing, and fails when a file is missing or stale.
// `bun run typecheck` type-checks `.step` files themselves (`src/volar.ts`).
import { $ } from 'bun'
import { join, relative, resolve } from 'node:path'
import { compileStep, findLang, locate, StepError } from './index'

const root = join(import.meta.dir, '../..')
const named = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const check = process.argv.includes('--check')
// The repository's files, new ones included, rather than a scan, which reaches folders it can't read.
const paths =
  named.length > 0
    ? named.map((path) => resolve(path))
    : (await $`git ls-files --cached --others --exclude-standard -- '*.step'`.cwd(root).text())
        .split('\n')
        .filter(Boolean)
        .map((name) => join(root, name))

let failed = false
for (const path of paths) {
  const name = relative(root, path)
  const source = await Bun.file(path).text()
  let code: string
  try {
    code = compileStep(source, path.split('/').at(-1)!, undefined, findLang(path)).code
  } catch (error) {
    if (!(error instanceof StepError)) throw error
    const { line, column } = locate(source, error.offset)
    console.error(`${name}:${line + 1}:${column + 1}: ${error.message}`)
    failed = true
    continue
  }
  const target = Bun.file(`${path}.tsx`)
  const current = (await target.exists()) ? await target.text() : undefined
  if (current === code) continue
  if (check) {
    console.error(`${name}.tsx is stale: run \`bun run steps\``)
    failed = true
  } else {
    await Bun.write(target, code)
    console.log(`${name}.tsx`)
  }
}
if (failed) process.exit(1)
