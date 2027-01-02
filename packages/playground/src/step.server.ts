import { compileStep, locate, StepError } from '@learning/step'
import { transform } from '@solidjs/compiler'
import 'server-only'
import ts from 'typescript'
import { toFunctionBody, type FunctionBody } from './module'
import { TRANSPILE } from './stepExamples'
import type { Issue, Position, StepFile } from './tree'

function toPosition(source: string, offset: number): Position {
  const { line, column } = locate(source, offset)
  const end = source.indexOf('\n', offset)
  return {
    line: line + 1,
    column: column + 1,
    endLine: line + 1,
    endColumn: (end === -1 ? source.length : end) - offset + column + 1,
  }
}

/** A `.step` file of a page as the server compiles it. */
export type CompiledStep = {
  /** What the frame runs, unless the file has a mistake. */
  module: FunctionBody | null
  /** The TypeScript it compiles to, for the page's editor to know its steps, unless the compiler can't read it. */
  declaration: string | undefined
  issues: Issue[]
}

/**
 * A `.step` file of a page, compiled as the site compiles one (`packages/step/vite.ts`), with Solid's compiler,
 * into the body of a function that the playground's frame runs, and what is wrong in it.
 * It may import the page's other files as the page does, `./Factor.step`,
 * and the modules the frame has, which the playground checks (`checkStepFile`).
 * A page's `step` blocks (`page`, `readPageSteps`) are compiled so too, their mistakes the page's.
 * French prose whose spaces are wrong still shows: what an assistant writes, or a teacher pastes, has none of them right.
 * It runs nothing: the frame runs it, sandboxed (`Frame.tsx`).
 */
export function compileStepFile(file: StepFile, page = false): CompiledStep {
  const { name, source } = file
  const issues: Issue[] = []
  const report = (error: StepError) =>
    issues.push({
      message: error.message,
      position: toPosition(source, error.offset),
      // A course refuses French prose without its no-break spaces; here, it only says so.
      severity: error.rewrite ? 'warning' : 'error',
      ...(page ? {} : { file: name }),
      inEditor: true,
    })
  let code: string
  try {
    code = compileStep(source, name, report).code
  } catch (error) {
    if (!(error instanceof StepError)) throw error
    report(error)
    return { module: null, declaration: undefined, issues }
  }
  if (issues.some((issue) => issue.severity === 'error'))
    return { module: null, declaration: code, issues }

  try {
    const javascript = ts.transpileModule(code, {
      compilerOptions: TRANSPILE,
      fileName: `${name}.tsx`,
    }).outputText
    const compiled = transform(javascript, {
      generate: 'dom',
      moduleName: '@solidjs/web',
      filename: `${name}.jsx`,
    }).code
    return { module: toFunctionBody(compiled), declaration: code, issues }
  } catch (error) {
    issues.push({
      message: `Le fichier ne peut pas être compilé\u00a0: ${error instanceof Error ? error.message : String(error)}`,
      position: toPosition(source, 0),
      severity: 'error',
      ...(page ? {} : { file: name }),
    })
    return { module: null, declaration: code, issues }
  }
}
