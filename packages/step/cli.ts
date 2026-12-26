// Compiles `.step` files to the `.step.tsx` beside each: every file of the repository (`bun run steps`),
// or those named after the options.
// `--check` writes nothing and fails when a file is missing or stale, as CI does;
// `--types` reports TypeScript's errors where they are in the `.step` files;
// `--json` prints the mistakes as JSON, for the VS Code extension.
import { $ } from 'bun'
import { join, relative, resolve } from 'node:path'
import ts from 'typescript'
import { checkSteps, compileStep, locate, StepError, type StepDiagnostic } from './index'

const root = join(import.meta.dir, '../..')
const options = process.argv.slice(2).filter((arg) => arg.startsWith('--'))
const named = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const check = options.includes('--check')
// The repository's files, new ones included, rather than a scan, which reaches folders it can't read.
const paths =
  named.length > 0
    ? named.map((path) => resolve(path))
    : (await $`git ls-files --cached --others --exclude-standard -- '*.step'`.cwd(root).text())
        .split('\n')
        .filter(Boolean)
        .map((name) => join(root, name))

const mistakes: StepDiagnostic[] = []
for (const path of paths) {
  const source = await Bun.file(path).text()
  let code: string
  try {
    code = compileStep(source, path.split('/').at(-1)!).code
  } catch (error) {
    if (!(error instanceof StepError)) throw error
    mistakes.push({
      path,
      ...locate(source, error.offset),
      length: 1,
      message: error.message,
      severity: 'error',
    })
    continue
  }
  const target = Bun.file(`${path}.tsx`)
  const current = (await target.exists()) ? await target.text() : undefined
  if (current === code) continue
  if (check)
    mistakes.push({
      path,
      line: 0,
      column: 0,
      length: 1,
      message: `${relative(root, path)}.tsx is stale: run \`bun run steps\``,
      severity: 'error',
    })
  else {
    await Bun.write(target, code)
    if (!options.includes('--json')) console.log(`${relative(root, path)}.tsx`)
  }
}
if (options.includes('--types'))
  mistakes.push(...checkSteps(ts, join(root, 'tsconfig.json'), paths))

if (options.includes('--json')) console.log(JSON.stringify(mistakes))
else
  for (const { path, line, column, message } of mistakes)
    console.error(`${relative(root, path)}:${line + 1}:${column + 1}: ${message}`)
if (mistakes.some((mistake) => mistake.severity === 'error') && !options.includes('--json'))
  process.exit(1)
