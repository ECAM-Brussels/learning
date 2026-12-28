import { findExamples } from '@learning/step/examples'
import ts from 'typescript'

export const TRANSPILE: ts.CompilerOptions = {
  jsx: ts.JsxEmit.Preserve,
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ESNext,
}

/** What TypeScript can't read in some code, before it reads its types: its first syntax error. */
function findSyntaxError(code: string, file: string) {
  const { diagnostics } = ts.transpileModule(code, {
    compilerOptions: TRANSPILE,
    fileName: file,
    reportDiagnostics: true,
  })
  const first = diagnostics?.[0]
  return first && ts.flattenDiagnosticMessageText(first.messageText, '\n')
}

/**
 * The examples of a `.step` file, the JSX below `@example` in its doc comments, that aren't JSX,
 * which the editor's worker reports as the compiler's mistakes are, as it is typed (`step.worker.ts`).
 */
export function checkExamples(source: string) {
  const found: { message: string; offset: number }[] = []
  for (const example of findExamples(source)) {
    const error = findSyntaxError(`<>\n${example.code}</>`, 'example.tsx')
    if (error)
      found.push({
        message: `L'exemple n'est pas du JSX valide\u00a0: ${error}`,
        offset: example.offset,
      })
  }
  return found
}
