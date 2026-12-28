import { compileStep, findExamples, locate, StepError } from '@learning/step'
import { transform } from '@solidjs/compiler'
import 'server-only'
import ts from 'typescript'
import { toFunctionBody } from './module'
import type { Compiled, Issue, Position, StepCode } from './tree'

/** The file the compiler names in what it generates. */
const FILE = 'Exercice.step'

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

const TRANSPILE: ts.CompilerOptions = {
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
 * A `.step` file compiled as the site compiles one (`packages/step/vite.ts`), with Solid's compiler,
 * into the body of a function that the playground's frame runs, and what is wrong in it.
 * The page it shows is the file's examples, the JSX below `@example` in its doc comments:
 * the step with the data a page gives it.
 * It runs nothing: the frame runs it, sandboxed (`Frame.tsx`).
 */
export function compileStepSource(source: string): Compiled {
  const issues: Issue[] = []
  const report = (error: StepError) =>
    issues.push({
      message: error.message,
      position: toPosition(source, error.offset),
      severity: 'error',
    })
  let step: StepCode
  try {
    const built = compileStep(source, FILE, report)
    step = {
      code: built.code,
      segments: built
        .listSegments()
        .filter((segment) => segment.exact)
        .map(({ gen, length, src }) => ({ gen, length, src })),
    }
  } catch (error) {
    if (!(error instanceof StepError)) throw error
    report(error)
    return { nodes: [], issues, page: null }
  }
  const examples = findExamples(source)
  if (examples.length === 0) {
    const declared = /^step\s+(\w+)/m.exec(source)
    const name = declared?.[1] ?? 'Exercice'
    issues.push({
      message: `Écrivez un exemple de l'exercice dans son commentaire, sous \`@example\`, tel qu'une page l'écrit, avec ses données\u00a0: \`<${name} id="exemple" … />\`. L'atelier le montre.`,
      position: toPosition(source, declared?.index ?? 0),
      severity: 'error',
    })
  }
  for (const example of examples) {
    const error = findSyntaxError(`<>\n${example.code}</>`, 'example.tsx')
    if (error) {
      issues.push({
        message: `L'exemple n'est pas du JSX valide\u00a0: ${error}`,
        position: toPosition(source, example.offset),
        severity: 'error',
      })
    }
  }
  if (issues.length > 0) return { nodes: [], issues, page: null, step }

  const page = `${step.code}\nexport default function Examples() {\n  return <>\n${examples.map((example) => example.code).join('')}</>\n}\n`
  try {
    const javascript = ts.transpileModule(page, {
      compilerOptions: TRANSPILE,
      fileName: 'exercise.tsx',
    }).outputText
    const compiled = transform(javascript, {
      generate: 'dom',
      moduleName: '@solidjs/web',
      filename: 'exercise.jsx',
    }).code
    return { nodes: [], issues, page: toFunctionBody(compiled), step }
  } catch (error) {
    return {
      nodes: [],
      page: null,
      step,
      issues: [
        {
          message: `L'exercice ne peut pas être compilé\u00a0: ${error instanceof Error ? error.message : String(error)}`,
          position: toPosition(source, 0),
          severity: 'error',
        },
      ],
    }
  }
}
