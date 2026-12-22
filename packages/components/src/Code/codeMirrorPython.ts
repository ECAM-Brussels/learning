import { autocompletion, type CompletionSource } from '@codemirror/autocomplete'
import { linter, type Diagnostic } from '@codemirror/lint'
import type { Text } from '@codemirror/state'
import { tw } from '../classes'
import { completePython } from './python'
import { checkPython, LINT_DELAY } from './pythonLint'

const TYPES: Record<string, string> = {
  module: 'namespace',
  class: 'class',
  instance: 'variable',
  function: 'function',
  param: 'variable',
  keyword: 'keyword',
  property: 'property',
  statement: 'variable',
}

const completeWithJedi: CompletionSource = async (context) => {
  const word = context.matchBefore(/\w*/)!
  const afterDot = context.state.sliceDoc(word.from - 1, word.from) === '.'
  if (word.from === word.to && !afterDot && !context.explicit) return null
  const line = context.state.doc.lineAt(context.pos)
  const items = await completePython(
    context.state.doc.toString(),
    line.number,
    context.pos - line.from,
  )
  return {
    from: word.from,
    options: items.map((item, index) => ({
      label: item.name,
      type: TYPES[item.type] ?? 'text',
      detail: item.detail,
      // Jedi's order, among the names that match what is typed equally well.
      boost: -Math.min(index, 99),
    })),
    validFor: /^\w*$/,
  }
}

/** A position Ruff gives, its line and column counted from 1, as an offset in the document. */
function findOffset(doc: Text, position: { line: number; column: number }) {
  const line = doc.line(Math.min(Math.max(position.line, 1), doc.lines))
  return Math.min(line.from + position.column - 1, line.to)
}

/**
 * Completions from Jedi, in the Python worker, and Ruff's underlines, as Monaco has them
 * (`python.ts`, `pythonLint.ts`): a student on a tablet gets the same help.
 * Hover is left out, since a finger doesn't hover; a call's signature shows above the code, as in Monaco (`followSignature`).
 */
export function pythonTools(options: { math?: boolean | undefined }) {
  return [
    autocompletion({ override: [completeWithJedi] }),
    linter(
      async (view) => {
        const doc = view.state.doc
        // Ruff failing to load leaves the editor as it was, without underlines.
        const diagnostics = await checkPython(doc.toString(), options).catch(() => [])
        return diagnostics.map(({ severity, message, start, end }): Diagnostic => ({
          from: findOffset(doc, start),
          to: findOffset(doc, end),
          severity,
          message,
          ...(severity === 'hint' ? { markClass: tw`opacity-50` } : {}),
        }))
      },
      { delay: LINT_DELAY },
    ),
  ]
}
