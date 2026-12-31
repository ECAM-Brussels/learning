import { findStepBlock } from '@learning/mdx/fence'
import {
  complete,
  describe,
  diagnose,
  fold,
  outline,
  type PageSymbol,
} from '@learning/mdx/language'
import 'client-only'
import * as monaco from 'monaco-editor'
import { completeProps } from './complete'
import { showFormulas } from './formulaHover'
import type { Report } from './lintProse'
import { indentStepBlocks, startLanguageServer, writePlusMinus } from './stepServer'
import { createPageTypes, loadTypes, resolveCompletion, type PageTypes } from './typescript'

const suggestionKinds = {
  component: monaco.languages.CompletionItemKind.Snippet,
  directive: monaco.languages.CompletionItemKind.Keyword,
  skill: monaco.languages.CompletionItemKind.Value,
}

/**
 * Monaco's own settings for MDX indent after any tag, even `<Factor … />`, and close `_`, `**` and `'`,
 * which LaTeX (`x_1`) and French (`l'expression`) type alone.
 * It sets them once it meets the language and has loaded them: these replace them afterwards.
 */
async function replaceMdxSettings() {
  await import('monaco-editor/languages/definitions/mdx/mdx')
  await new Promise((resolve) => setTimeout(resolve))
  monaco.languages.setLanguageConfiguration('mdx', {
    autoClosingPairs: [
      { open: '"', close: '"' },
      { open: '`', close: '`' },
      { open: '{', close: '}' },
      { open: '(', close: ')' },
      { open: '[', close: ']' },
    ],
    onEnterRules: [
      ...['-', '+', '*'].map((marker) => ({
        beforeText: new RegExp(`^\\s*\\${marker} .+`),
        action: { indentAction: monaco.languages.IndentAction.None, appendText: `${marker} ` },
      })),
      // An opening tag alone on its line, its children below.
      {
        beforeText: /^\s*<[\w.]+(\s[^>]*)?(?<!\/)>\s*$/,
        afterText: /^<\/[\w.]+>/,
        action: { indentAction: monaco.languages.IndentAction.IndentOutdent },
      },
      {
        beforeText: /^\s*<[\w.]+(\s[^>]*)?(?<!\/)>\s*$/,
        action: { indentAction: monaco.languages.IndentAction.Indent },
      },
    ],
  })
}

/** The reports of each editor that a fix goes with, by the address of its model, for its quick fixes. */
const fixes = new Map<string, Report[]>()

const symbolKinds = {
  heading: monaco.languages.SymbolKind.String,
  directive: monaco.languages.SymbolKind.Namespace,
  exercise: monaco.languages.SymbolKind.Function,
}

/** Each editor's TypeScript, by the address of its model. */
const pageTypes = new Map<string, PageTypes>()

/** How long TypeScript waits once the page stops changing before checking it again, in milliseconds. */
const CHECK_DELAY = 400

let configured = false
/**
 * Sets Monaco up for the playground's MDX, once:
 * completes the components a page may use, with their usual props, and then their props.
 */
function configureMdx() {
  if (configured) return
  configured = true
  monaco.languages.onLanguageEncountered('mdx', () => void replaceMdxSettings())
  monaco.languages.registerHoverProvider('mdx', {
    provideHover: (model, position) => pageTypes.get(model.uri.toString())?.hover(model, position),
  })
  monaco.languages.registerHoverProvider('mdx', {
    provideHover(model, position) {
      const described = describe(model.getValue(), model.getOffsetAt(position))
      if (!described) return undefined
      return {
        contents: [{ value: described.text }],
        range: monaco.Range.fromPositions(
          model.getPositionAt(described.start),
          model.getPositionAt(described.end),
        ),
      }
    },
  })
  monaco.languages.registerDocumentSymbolProvider('mdx', {
    provideDocumentSymbols: (model) => {
      const toRange = (span: { start: number; end: number }) =>
        monaco.Range.fromPositions(model.getPositionAt(span.start), model.getPositionAt(span.end))
      const toSymbol = (symbol: PageSymbol): monaco.languages.DocumentSymbol => ({
        name: symbol.name,
        detail: '',
        kind: symbolKinds[symbol.kind],
        tags: [],
        range: toRange(symbol),
        selectionRange: toRange(symbol.selection),
        children: symbol.children.map(toSymbol),
      })
      return outline(model.getValue()).map(toSymbol)
    },
  })
  monaco.languages.registerFoldingRangeProvider('mdx', {
    provideFoldingRanges: (model) =>
      fold(model.getValue()).map(({ start, end, kind }) => ({
        start: start + 1,
        end: end + 1,
        kind: kind && monaco.languages.FoldingRangeKind.Imports,
      })),
  })
  monaco.languages.registerCodeActionProvider('mdx', {
    provideCodeActions(model, range) {
      const actions = (fixes.get(model.uri.toString()) ?? [])
        .filter((report) => {
          const reported = monaco.Range.fromPositions(
            model.getPositionAt(report.start),
            model.getPositionAt(report.end),
          )
          return monaco.Range.areIntersectingOrTouching(reported, range)
        })
        .map((report) => ({
          title: `Corriger\u00a0: ${report.message}`,
          kind: 'quickfix',
          isPreferred: true,
          edit: {
            edits: [
              {
                resource: model.uri,
                versionId: model.getVersionId(),
                textEdit: {
                  range: monaco.Range.fromPositions(
                    model.getPositionAt(report.fix!.start),
                    model.getPositionAt(report.fix!.end),
                  ),
                  text: report.fix!.text,
                },
              },
            ],
          },
        }))
      // Nothing to release: the actions hold only text.
      return { actions, dispose: () => undefined }
    },
  })
  monaco.languages.registerSignatureHelpProvider('mdx', {
    signatureHelpTriggerCharacters: ['(', ','],
    provideSignatureHelp: (model, position) =>
      pageTypes.get(model.uri.toString())?.signature(model, position),
  })
  monaco.languages.registerCompletionItemProvider('mdx', {
    triggerCharacters: ['<', ' ', '.', ':', '"', '/'],
    resolveCompletionItem: resolveCompletion,
    async provideCompletionItems(model, position) {
      // In a `step` block, the step's keywords and names (`stepServer.ts`).
      if (findStepBlock(model.getValue(), model.getOffsetAt(position))) return undefined
      // In the page's code, TypeScript's.
      const code = await pageTypes.get(model.uri.toString())?.complete(model, position)
      if (code) return code
      const before = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      })
      // Components, the site's directives and skills (`@learning/mdx/language`): a page here imports nothing.
      const offered = complete(model.getValue(), model.getOffsetAt(position))
      if (offered) {
        return {
          suggestions: offered.map((item) => {
            const start = model.getPositionAt(item.range.start)
            const end = model.getPositionAt(item.range.end)
            return {
              label: item.label,
              filterText: item.filter,
              kind: suggestionKinds[item.kind],
              detail: item.detail,
              insertText: item.snippet,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              range: monaco.Range.fromPositions(start, end),
            }
          }),
        }
      }
      const props = await completeProps(before)
      const word = model.getWordUntilPosition(position)
      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      )
      return {
        suggestions: props.map((prop) => ({
          label: prop.label,
          kind: monaco.languages.CompletionItemKind.Property,
          insertText: prop.snippet,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        })),
      }
    },
  })
}

/** Starts the language server of `.step` files once the page has a `step` block, which it reads too. */
const readSteps = (source: string) => {
  if (/^(`{3,}|~{3,})step\b/m.test(source)) void startLanguageServer()
}

/**
 * What helps with a page's MDX in one Monaco editor, which `Code` started:
 * TypeScript's and ESLint's mistakes, completions, hovers, outline and quick fixes, and a formula above itself.
 * `declare` gives it the TypeScript that each `.step` file of the page compiles to, by its name, which its code may import.
 */
export function helpWithPage(editor: monaco.editor.IStandaloneCodeEditor) {
  configureMdx()
  const model = editor.getModel()!
  const address = model.uri.toString()
  const types = createPageTypes(model.getValue())
  void loadTypes()
  let checking: ReturnType<typeof setTimeout> | undefined
  /** TypeScript's mistakes, a moment after the page stops changing. */
  const check = () => {
    clearTimeout(checking)
    checking = setTimeout(() => {
      void types.diagnose(model).then((markers) => {
        if (!model.isDisposed()) monaco.editor.setModelMarkers(model, 'typescript', markers)
      })
      // ESLint and the prose rules, loaded with the first check, once ESLint finds the `process` it reads.
      void import('./process')
        .then(() => Promise.all([import('./lint'), import('./lintProse')]))
        .then(([{ lintCode }, { lintProse }]) => {
          if (model.isDisposed()) return
          const shadow = types.shadow()
          const source = model.getValue()
          const reports = [
            ...lintCode(source, shadow),
            ...lintProse(source, shadow),
            ...diagnose(source),
          ]
          fixes.set(
            address,
            reports.filter((report): report is Report => 'fix' in report && !!report.fix),
          )
          monaco.editor.setModelMarkers(
            model,
            'eslint',
            reports.map((report) => {
              const start = model.getPositionAt(report.start)
              const end = model.getPositionAt(report.end)
              return {
                message: report.message,
                severity:
                  report.severity === 'error'
                    ? monaco.MarkerSeverity.Error
                    : monaco.MarkerSeverity.Warning,
                startLineNumber: start.lineNumber,
                startColumn: start.column,
                endLineNumber: end.lineNumber,
                endColumn: end.column,
              }
            }),
          )
        })
    }, CHECK_DELAY)
  }

  pageTypes.set(address, types)
  readSteps(model.getValue())
  const typing = [indentStepBlocks(editor), writePlusMinus(editor)]
  showFormulas(editor)
  const changes = editor.onDidChangeModelContent(() => {
    // Their places are those of the text before: the next check finds them again.
    fixes.delete(address)
    const value = editor.getValue()
    readSteps(value)
    types.update(value)
    check()
  })
  check()
  return {
    declare(declarations: Record<string, string>) {
      types.declare(declarations)
      check()
    },
    stop() {
      clearTimeout(checking)
      for (const each of typing) each.dispose()
      changes.dispose()
      pageTypes.delete(address)
      fixes.delete(address)
      types.dispose()
    },
  }
}
