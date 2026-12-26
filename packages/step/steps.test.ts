import { $ } from 'bun'
import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { compileStep, findLang } from './index'

const root = join(import.meta.dir, '../..')
const listed = await $`git ls-files --cached --others --exclude-standard -- '*.step'`
  .cwd(root)
  .text()

// TypeScript checks the code a `.step` file compiles to, which only holds while that code is up to date:
// outside CI, a stale file is rewritten, as `pages.json` is.
for (const name of listed.split('\n').filter(Boolean))
  test(`${name}.tsx is what ${name} compiles to`, async () => {
    const path = join(root, name)
    const code = compileStep(
      await Bun.file(path).text(),
      name.split('/').at(-1)!,
      undefined,
      findLang(path),
    ).code
    const target = Bun.file(`${path}.tsx`)
    const current = (await target.exists()) ? await target.text() : undefined
    if (current !== code && !process.env.CI) await Bun.write(target, code)
    else expect(current).toBe(code)
  })
