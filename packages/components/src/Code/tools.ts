import type { Extension } from '@codemirror/state'
import type * as monaco from 'monaco-editor'

/** Something wrong at a place of the code, its lines and columns counted from 1, which the editor underlines. */
export type CodeIssue = {
  message: string
  severity: 'error' | 'warning'
  position: { line: number; column: number; endLine: number; endColumn: number }
  /** Monaco's `tools` find it too, and underline it themselves: only CodeMirror, which has no such tools, shows it. */
  inEditor?: boolean
}

/**
 * What helps with a language that whoever shows the code knows, not the editor: completions, hovers, checks.
 * Each editor loads its own once `Code` chooses it, so that a phone never loads Monaco's.
 */
export type EditorTools = {
  /** Loads Monaco's: called with each editor as it starts, it returns what stops them. */
  monaco?: () => Promise<(editor: monaco.editor.IStandaloneCodeEditor) => () => void>
  /** Loads CodeMirror's, as an extension. */
  codemirror?: () => Promise<Extension>
}

/** What the page around an editor may ask it. */
export type EditorHandle = {
  /**
   * Writes a snippet as a block of its own, on the line the cursor is on if it is empty, below it otherwise,
   * in Monaco's form: `${1:…}` is where the cursor goes next.
   */
  insert: (snippet: string) => void
  /** Shows a line, counted from 1, near the top, the cursor at its start. */
  reveal: (line: number) => void
}
