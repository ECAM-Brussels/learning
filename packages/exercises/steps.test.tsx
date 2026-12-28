import { listModuleFeedbackTests } from '@learning/core/testing'
import { Glob } from 'bun'
import { describe, test } from 'bun:test'

// A `.step` file is the spec of its steps: each case of a feedback holds the answers that lead to it (`test`),
// and the right answers written otherwise (`accept`), which these tests give the step.
for (const path of new Glob('**/*.step').scanSync({ cwd: import.meta.dir })) {
  if (path.includes('node_modules')) continue
  const module = (await import(`./${path}`)) as Record<string, unknown>
  describe(path, () => {
    for (const [title, run] of listModuleFeedbackTests(module)) test(title, run)
  })
}
