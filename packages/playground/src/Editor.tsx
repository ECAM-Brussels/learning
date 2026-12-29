import { cn } from '@learning/components'
import { CODE_PADDING, LINE_NUMBERS } from '@learning/components/src/Code/frame'
import { CODE_THEME } from '@learning/components/src/Code/highlighter'
import { colourMonaco, setUpMonaco } from '@learning/components/src/Code/monacoSetup'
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
import { createEffect, createSignal, onSettled, Show, untrack } from 'solid-js'
import { allowed } from './components'
import { showFormulas } from './formulaHover'
import type { Report } from './lint'
import { CodeSkeleton } from './Loading'
import { indentStepBlocks, startLanguageServer } from './stepServer'
import type { Issue } from './tree'
import { createPageTypes, loadTypes, resolveCompletion, type PageTypes } from './typescript'

setUpMonaco()
const colours = colourMonaco(['mdx'])

/** The component whose opening tag the cursor is in, as `<Factor expr="x" |`, and the text before it. */
const OPENING_TAG = /<([A-Z][\w.]*)\s[^<>]*$/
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
      const tag = OPENING_TAG.exec(before)
      const entry = tag && Object.hasOwn(allowed, tag[1]!) ? allowed[tag[1]!] : undefined
      const props = (await entry?.props()) ?? []
      const word = model.getWordUntilPosition(position)
      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      )
      return {
        suggestions: props.map((prop) => ({
          label: prop,
          kind: monaco.languages.CompletionItemKind.Property,
          insertText: `${prop}="$1"`,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
        })),
      }
    },
  })
}

let pages = 0

/** Starts the language server of `.step` files once the page has a `step` block, which it reads too. */
const readSteps = (source: string) => {
  if (/^(`{3,}|~{3,})step\b/m.test(source)) void startLanguageServer()
}

/** What the page around the editor may ask it. */
export type EditorHandle = {
  /** Writes a snippet where the cursor is, `$1` being where it goes next. */
  insert: (snippet: string) => void
  /** Shows a line, counted from 1, near the top, the cursor at its start. */
  reveal: (line: number) => void
}

/**
 * The source of a page of the playground, in Monaco, as MDX:
 * what is wrong in it is underlined, `<` completes the components it may use, and a formula shows above itself.
 * It fills the box it is in, or grows with its text (`grow`), as an example of the documentation does.
 */
export default function Editor(props: {
  value: string
  onChange: (value: string) => void
  issues?: Issue[]
  /** The TypeScript that each `.step` file of the page compiles to, by its name, which its code may import. */
  declarations?: Record<string, string>
  grow?: boolean
  class?: string
  ref?: (handle: EditorHandle) => void
  /** The line at the top of the editor, counted from 0, as it scrolls. */
  onTopLine?: (line: number) => void
  /**
   * The page's address in the editor, `/playground/<page>/index.mdx`, beside its `.step` files (`StepEditor`),
   * which its `step` blocks may import.
   */
  path?: string
}) {
  let container!: HTMLDivElement
  let editor: monaco.editor.IStandaloneCodeEditor | undefined
  const types = createPageTypes(untrack(() => props.value))
  void loadTypes()
  let checking: ReturnType<typeof setTimeout> | undefined
  /** TypeScript's mistakes, a moment after the page stops changing. */
  const check = () => {
    clearTimeout(checking)
    checking = setTimeout(() => {
      const model = editor?.getModel()
      if (!model) return
      void types.diagnose(model).then((markers) => {
        if (!model.isDisposed()) monaco.editor.setModelMarkers(model, 'typescript', markers)
      })
      // ESLint and the prose rules, loaded with the first check, once ESLint finds the `process` it reads.
      void import('./process')
        .then(() => import('./lint'))
        .then(({ lintCode, lintProse }) => {
          if (model.isDisposed()) return
          const shadow = types.shadow()
          const reports = [
            ...lintCode(shadow),
            ...lintProse(model.getValue(), shadow),
            ...diagnose(model.getValue()),
          ]
          fixes.set(
            model.uri.toString(),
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

  createEffect(
    () => props.value,
    (value) => {
      if (editor && editor.getValue() !== value) editor.setValue(value)
    },
  )
  const mark = (issues: readonly Issue[]) => {
    const model = editor?.getModel()
    if (!model) return
    monaco.editor.setModelMarkers(
      model,
      'playground',
      issues.map((issue) => ({
        message: issue.message,
        severity:
          issue.severity === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
        startLineNumber: issue.position.line,
        startColumn: issue.position.column,
        endLineNumber: issue.position.endLine,
        endColumn: issue.position.endColumn,
      })),
    )
  }
  createEffect(() => props.issues ?? [], mark)
  createEffect(
    () => props.declarations ?? {},
    (declarations) => {
      types.declare(declarations)
      check()
    },
  )

  const [loaded, setLoaded] = createSignal(false, { name: 'playground-editor-loaded' })

  onSettled(() => {
    let disposed = false
    void colours.then(() => {
      if (disposed) return
      configureMdx()
      const font = getComputedStyle(container)
      editor = monaco.editor.create(container, {
        // The source as it is now: the effect above follows it from here.
        model: monaco.editor.createModel(
          untrack(() => props.value),
          'mdx',
          monaco.Uri.file(untrack(() => props.path) ?? `/page-${++pages}/index.mdx`),
        ),
        theme: CODE_THEME,
        fontFamily: font.fontFamily,
        fontSize: Number.parseFloat(font.fontSize),
        lineHeight: Number.parseFloat(font.lineHeight),
        padding: { top: CODE_PADDING, bottom: CODE_PADDING },
        lineNumbersMinChars: LINE_NUMBERS.minDigits,
        lineDecorationsWidth: LINE_NUMBERS.gap,
        glyphMargin: false,
        folding: false,
        wordWrap: 'on',
        minimap: { enabled: false },
        automaticLayout: true,
        fixedOverflowWidgets: true,
        scrollBeyondLastLine: false,
        renderLineHighlightOnlyWhenFocus: true,
        overviewRulerLanes: 0,
        hover: { above: false },
        scrollbar: { alwaysConsumeMouseWheel: !untrack(() => props.grow) },
        // Words of the page would only repeat its text.
        wordBasedSuggestions: 'off',
        // French typography puts them before `:`, `?` and `!`.
        unicodeHighlight: { allowedCharacters: { '\u00a0': true, '\u202f': true } },
      })
      setLoaded(true)
      readSteps(untrack(() => props.value))
      indentStepBlocks(editor)
      showFormulas(editor)
      pageTypes.set(editor.getModel()!.uri.toString(), types)
      editor.onDidChangeModelContent(() => {
        // Their places are those of the text before: the next check finds them again.
        fixes.delete(editor!.getModel()!.uri.toString())
        const value = editor!.getValue()
        readSteps(value)
        types.update(value)
        check()
        props.onChange(value)
      })
      check()
      // Those found while Monaco loaded: the effect above marks the next ones.
      mark(untrack(() => props.issues ?? []))
      if (untrack(() => props.grow)) {
        const fit = () => {
          container.style.height = `${editor!.getContentHeight()}px`
          editor!.layout()
        }
        editor.onDidContentSizeChange(fit)
        fit()
      }
      const showTop = () =>
        props.onTopLine?.((editor!.getVisibleRanges()[0]?.startLineNumber ?? 1) - 1)
      editor.onDidScrollChange(showTop)
      showTop()
      props.ref?.({
        reveal: (line) => {
          editor!.revealLineNearTop(line)
          editor!.setPosition({ lineNumber: line, column: 1 })
          editor!.focus()
        },
        insert: (snippet) => {
          const model = editor!.getModel()!
          const { lineNumber } = editor!.getPosition()!
          // A block, on lines of its own: after the line the cursor is on, unless it is empty.
          const empty = model.getLineContent(lineNumber).trim() === ''
          const end = model.getLineMaxColumn(lineNumber)
          editor!.setPosition({ lineNumber, column: empty ? 1 : end })
          editor!.focus()
          const controller = editor!.getContribution('snippetController2') as {
            insert: (template: string) => void
          } | null
          controller?.insert(empty ? `${snippet}\n` : `\n\n${snippet}\n`)
        },
      })
    })
    return () => {
      disposed = true
      clearTimeout(checking)
      const model = editor?.getModel()
      if (model) {
        pageTypes.delete(model.uri.toString())
        fixes.delete(model.uri.toString())
      }
      types.dispose()
      editor?.dispose()
      model?.dispose()
      editor = undefined
    }
  })

  return (
    <div
      ref={container}
      class={cn(
        'bg-white font-mono text-sm/normal',
        '[&_.monaco-editor]:[--vscode-editor-background:var(--color-white)]! [&_.monaco-editor]:[--vscode-editorGutter-background:var(--color-white)]!',
        props.grow ? 'min-h-24' : 'h-full',
        props.class,
      )}
    >
      {/* Until Monaco is there, which then adds its own elements beside it. */}
      <Show when={!loaded()}>
        <CodeSkeleton class={props.grow ? 'space-y-2 py-3' : undefined} />
      </Show>
    </div>
  )
}
