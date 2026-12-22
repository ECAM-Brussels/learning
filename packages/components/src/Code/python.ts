import { python } from '@learning/repl'
import type * as Monaco from 'monaco-editor'
import { splitSignature } from './signature'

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
 * The signature of the call around a place in the code, its line counted from 1 and its column from 0, if any.
 * The editor shows it in a bar above the code (`Code/index.tsx`) rather than in Monaco's box,
 * which opens above the line, over the question.
 */
export async function findSignature(code: string, line: number, column: number) {
  const [signature] = await python.complete(code, 'signatures', line, column)
  return signature && splitSignature(signature)
}

/**
 * Completions and documentation on hover for Python editors, from Jedi in the Python worker:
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
