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
 * What keeps the step playground from showing a `.step` file, beyond what the compiler refuses:
 * it shows its examples (`findExamples`), so it needs one, and each must be JSX.
 * The server reports them with the page, and the editor's worker as it is typed (`step.worker.ts`).
 */
export function checkExamples(source: string) {
  const examples = findExamples(source)
  const found: { message: string; offset: number }[] = []
  if (examples.length === 0) {
    const declared = /^step\s+(\w+)/m.exec(source)
    const name = declared?.[1] ?? 'Exercice'
    found.push({
      message: `Écrivez un exemple de l'exercice dans son commentaire, sous \`@example\`, tel qu'une page l'écrit, avec ses données\u00a0: \`<${name} id="exemple" … />\`. L'atelier le montre.`,
      offset: declared?.index ?? 0,
    })
  }
  for (const example of examples) {
    const error = findSyntaxError(`<>\n${example.code}</>`, 'example.tsx')
    if (error)
      found.push({
        message: `L'exemple n'est pas du JSX valide\u00a0: ${error}`,
        offset: example.offset,
      })
  }
  return found
}
