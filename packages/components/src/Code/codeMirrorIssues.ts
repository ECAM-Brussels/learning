import { linter, type Diagnostic } from '@codemirror/lint'
import { StateEffect, StateField, type Extension, type Text } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import type { CodeIssue } from './tools'

/** A place, its line and column counted from 1, as an offset in the document. */
export function findOffset(doc: Text, position: { line: number; column: number }) {
  const line = doc.line(Math.min(Math.max(position.line, 1), doc.lines))
  return Math.min(line.from + position.column - 1, line.to)
}

const setIssues = StateEffect.define<readonly CodeIssue[]>()

/** The issues given last, which move with the text around them until the next ones. */
const shown = StateField.define<Diagnostic[]>({
  create: () => [],
  update(issues, transaction) {
    for (const effect of transaction.effects) {
      if (!effect.is(setIssues)) continue
      const { doc } = transaction.state
      return effect.value.map(({ message, severity, position }) => {
        const from = findOffset(doc, position)
        const to = findOffset(doc, { line: position.endLine, column: position.endColumn })
        return { from, to: Math.max(from, to), message, severity }
      })
    }
    if (!transaction.docChanged) return issues
    return issues.map((issue) => {
      const from = transaction.changes.mapPos(issue.from)
      return { ...issue, from, to: Math.max(from, transaction.changes.mapPos(issue.to)) }
    })
  },
})

/** Underlines what `showIssues` gives, beside what the language's own checks find. */
export const issuesExtension: Extension = [
  shown,
  linter((view) => view.state.field(shown), {
    delay: 0,
    needsRefresh: (update) => update.startState.field(shown) !== update.state.field(shown),
  }),
]

export const showIssues = (view: EditorView, issues: readonly CodeIssue[]) => {
  view.dispatch({ effects: setIssues.of(issues) })
}
