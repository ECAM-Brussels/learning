import { Glob } from 'bun'
import { describe, setDefaultTimeout, test } from 'bun:test'

// Python takes seconds to load on the first run.
setDefaultTimeout(120_000)

// The exercises of the courses, in `.step` files and in their pages' blocks, are checked as the platform's are
// (`packages/exercises/steps.test.tsx`): each example leads to its case, and each `accept` is right.
const blocks = /^```(step|exercise|sequence) /m

// Before any exercise, so that they load with the mocks.
await import('../packages/core/src/exercise/test.mocks')

const { listModuleFeedbackTests } = await import('@learning/core/testing')

for (const path of new Glob('**/*.{step,mdx}').scanSync({ cwd: import.meta.dir })) {
  if (path.includes('node_modules')) continue
  if (path.endsWith('.mdx') && !blocks.test(await Bun.file(`${import.meta.dir}/${path}`).text()))
    continue
  const module = (await import(path.endsWith('.mdx') ? `./${path}?step` : `./${path}`)) as Record<
    string,
    unknown
  >
  describe(path, () => {
    for (const [title, run] of listModuleFeedbackTests(module)) test(title, run)
  })
}
