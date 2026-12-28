import { listStepFences } from '@learning/mdx/fence'
import { readPageSteps } from '@learning/step/page'
import 'server-only'
import { compilePageSource, PAGE_STEPS } from './compile.server'
import type { FunctionBody } from './module'
import { compileStepFile } from './step.server'
import type { Compiled, StepFile } from './tree'

/**
 * A page, its `step` blocks and its `.step` files, compiled as the site compiles them, and what is wrong in each:
 * the frame runs the page with the files it imports, those they import, and so on,
 * so that a mistake in one of those keeps the page from running, but not one in a file it doesn't use.
 */
export function compileProject(source: string, files: readonly StepFile[]): Compiled {
  const page = compilePageSource(source)
  const issues = [...page.issues]
  const modules: Record<string, FunctionBody> = {}
  const declarations: Record<string, string> = {}
  const failed = new Set<string>()
  if (listStepFences(source).length > 0) {
    // Its `step` blocks, as the `.step` file they make, their mistakes at their place in the page.
    const steps = compileStepFile({ name: 'index.mdx', source: readPageSteps(source) }, true)
    issues.push(...steps.issues)
    if (steps.module) modules[PAGE_STEPS] = steps.module
    else failed.add(PAGE_STEPS)
  }
  for (const file of files) {
    const compiled = compileStepFile(file)
    issues.push(...compiled.issues)
    if (compiled.declaration !== undefined) declarations[file.name] = compiled.declaration
    if (compiled.module) modules[`./${file.name}`] = compiled.module
    else failed.add(`./${file.name}`)
  }

  const used = new Set<string>()
  const visit = (imports: readonly string[]) => {
    for (const module of imports) {
      if (!module.startsWith('./') || used.has(module)) continue
      used.add(module)
      visit(modules[module]?.imports ?? [])
    }
  }
  visit(page.page?.imports ?? [])
  const runs = page.page && ![...used].some((module) => failed.has(module))
  return { nodes: page.nodes, issues, page: runs ? page.page : null, modules, declarations }
}
