import { python } from '@learning/repl'
import { noop } from 'es-toolkit'
import type * as Monaco from 'monaco-editor'

let registered = false

/**
 * Jedi's completions at a place in the code, its line counted from 1 and its column from 0,
 * in Jedi's order: the names of the code and the public ones first.
 */
export async function completePython(code: string, line: number, column: number) {
  const items = await python.complete(code, 'completions', line, column)
  // The runner's own names, such as `_learning_input`.
  return items.filter((item) => !item.name.startsWith('_learning'))
}

/**
 * Completions, signature help and documentation on hover for Python editors, from Jedi in the Python worker:
 * the standard library, NumPy, SymPy and whatever else the code imports, and what the last run computed.
 * Registered once for the page, the first time a Python editor is shown.
 */
export function registerPython(monaco: typeof Monaco) {
  if (registered) return
  registered = true
  const kinds = monaco.languages.CompletionItemKind
  const KINDS: Record<string, Monaco.languages.CompletionItemKind> = {
    module: kinds.Module,
    class: kinds.Class,
    instance: kinds.Variable,
    function: kinds.Function,
    param: kinds.Variable,
    path: kinds.File,
    keyword: kinds.Keyword,
    property: kinds.Property,
    statement: kinds.Variable,
  }
  const at = (model: Monaco.editor.ITextModel, position: Monaco.Position) =>
    [model.getValue(), position.lineNumber, position.column - 1] as const

  monaco.languages.registerCompletionItemProvider('python', {
    triggerCharacters: ['.'],
    async provideCompletionItems(model, position, _context, token) {
      const [code, line, column] = at(model, position)
      const items = await completePython(code, line, column)
      if (token.isCancellationRequested) return { suggestions: [] }
      const word = model.getWordUntilPosition(position)
      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      )
      return {
        suggestions: items.map((item, index) => ({
          label: item.name,
          kind: KINDS[item.type] ?? kinds.Text,
          detail: item.detail,
          insertText: item.name,
          range,
          sortText: String(index).padStart(4, '0'),
        })),
      }
    },
  })

  monaco.languages.registerSignatureHelpProvider('python', {
    signatureHelpTriggerCharacters: ['(', ','],
    signatureHelpRetriggerCharacters: [')'],
    async provideSignatureHelp(model, position) {
      const [code, line, column] = at(model, position)
      const signatures = await python.complete(code, 'signatures', line, column)
      if (signatures.length === 0) return null
      return {
        value: {
          signatures: signatures.map((signature) => ({
            label: signature.label,
            documentation: signature.doc,
            parameters: signature.params.map((label) => ({ label })),
          })),
          activeSignature: 0,
          activeParameter: signatures[0]!.index ?? 0,
        },
        dispose: noop,
      }
    },
  })

  monaco.languages.registerHoverProvider('python', {
    async provideHover(model, position) {
      const word = model.getWordAtPosition(position)
      if (!word) return null
      const [code, line, column] = at(model, position)
      const [help] = await python.complete(code, 'help', line, column)
      if (!help) return null
      return {
        range: new monaco.Range(
          position.lineNumber,
          word.startColumn,
          position.lineNumber,
          word.endColumn,
        ),
        // Docstrings are plain text or reStructuredText, not Markdown.
        contents: [{ value: `\`\`\`text\n${help.doc}\n\`\`\`` }],
      }
    },
  })
}
