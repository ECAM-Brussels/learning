import { listModuleFeedbackTests } from '@learning/core/testing'
import { Glob } from 'bun'
import { describe, setDefaultTimeout, test } from 'bun:test'

// Python takes seconds to load on the first run.
setDefaultTimeout(120_000)

// A `.step` file is the spec of its steps: each case of a feedback or mistake holds the answers that lead to it (`example`),
// beside the right answers (`accept`) and other wrong ones (`refuse`), which these tests give the step.
for (const path of new Glob('**/*.step').scanSync({ cwd: import.meta.dir })) {
  if (path.includes('node_modules')) continue
  const module = (await import(`./${path}`)) as Record<string, unknown>
  describe(path, () => {
    for (const [title, run] of listModuleFeedbackTests(module)) test(title, run)
  })
}
