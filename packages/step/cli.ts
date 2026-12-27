// Writes the `.step.tsx` beside each `.step` file, which git ignores, for what reads no `.step` file:
// the editor's TypeScript, which may be the native one that loads no plugin, and ESLint's typed rules.
// Every file of the repository (`bun run steps`, which `bun run lint` runs first), or those named.
// Vite and the tests compile `.step` files as they load them (`vite.ts`, `bun.ts`),
// and `bun run typecheck` type-checks them through Volar (`src/volar.ts`): none of them reads these files.
import { $ } from 'bun'
import { existsSync, rmSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { compileStep, findLang, locate, StepError } from './index'

const root = join(import.meta.dir, '../..')
const named = process.argv.slice(2)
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
  await Bun.write(target, code)
  console.log(`${name}.tsx`)
}
// A file whose `.step` is gone would let the editor's TypeScript still find what pages import from it.
if (named.length === 0)
  for (const name of // Git warns of, and fails on, the folders it can't read, such as the database's.
  (
    await $`git ls-files --others --ignored --exclude-standard -- '*.step.tsx'`
      .cwd(root)
      .quiet()
      .nothrow()
  ).stdout
    .toString()
    .split('\n')
    // A repository inside this one, such as a worktree, comes as its folder.
    .filter((name) => name.endsWith('.step.tsx')))
    if (!existsSync(join(root, name.slice(0, -'.tsx'.length)))) {
      rmSync(join(root, name))
      console.log(`removed ${name}`)
    }
if (failed) process.exit(1)
