import { cn } from '@learning/components'
import { CODE_PADDING, LINE_NUMBERS } from '@learning/components/src/Code/frame'
import { CODE_THEME } from '@learning/components/src/Code/highlighter'
import { colourMonaco, setUpMonaco } from '@learning/components/src/Code/monacoSetup'
import 'client-only'
import * as monaco from 'monaco-editor'
import { createEffect, onSettled, untrack } from 'solid-js'
import { allowed } from './components'
import type { Issue } from './tree'

setUpMonaco()
const colours = colourMonaco(['mdx'])

/** The component whose opening tag the cursor is in, as `<Factor expr="x" |`, and the text before it. */
const OPENING_TAG = /<([A-Z][\w.]*)\s[^<>]*$/
/** A component's name being typed, `<Fac|`. */
const TAG_NAME = /<([A-Z][\w.]*)?$/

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

let configured = false
/**
 * Sets Monaco up for the playground's MDX, once:
 * completes the components a page may use, with their usual props, and then their props.
 */
function configureMdx() {
  if (configured) return
  configured = true
  monaco.languages.onLanguageEncountered('mdx', () => void replaceMdxSettings())
  monaco.languages.registerCompletionItemProvider('mdx', {
    triggerCharacters: ['<', ' '],
    async provideCompletionItems(model, position) {
      const before = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      })
      const name = TAG_NAME.exec(before)
      if (name) {
        const start = position.column - name[0].length
        const range = new monaco.Range(
          position.lineNumber,
          start,
          position.lineNumber,
          position.column,
        )
        return {
          suggestions: Object.entries(allowed)
            .filter(([, entry]) => entry.snippet)
            .map(([label, entry]) => ({
              label,
              // What it replaces starts with `<`, which Monaco filters the suggestions by.
              filterText: `<${label}`,
              kind: monaco.languages.CompletionItemKind.Snippet,
              detail: entry.module,
              insertText: entry.snippet,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              range,
            })),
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

/** What the page around the editor may ask it. */
export type EditorHandle = {
  /** Writes a snippet where the cursor is, `$1` being where it goes next. */
  insert: (snippet: string) => void
}

/**
 * The source of a page of the playground, in Monaco, as MDX:
 * what is wrong in it is underlined, and `<` completes the components it may use.
 * It fills the box it is in, or grows with its text (`grow`), as an example of the documentation does.
 */
export default function Editor(props: {
  value: string
  onChange: (value: string) => void
  issues?: Issue[]
  grow?: boolean
  class?: string
  ref?: (handle: EditorHandle) => void
}) {
  let container!: HTMLDivElement
  let editor: monaco.editor.IStandaloneCodeEditor | undefined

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

  onSettled(() => {
    let disposed = false
    void colours.then(() => {
      if (disposed) return
      configureMdx()
      const font = getComputedStyle(container)
      editor = monaco.editor.create(container, {
        // The source as it is now: the effect above follows it from here.
        value: untrack(() => props.value),
        language: 'mdx',
        theme: CODE_THEME,
        fontFamily: font.fontFamily,
        fontSize: parseFloat(font.fontSize),
        lineHeight: parseFloat(font.lineHeight),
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
      editor.onDidChangeModelContent(() => props.onChange(editor!.getValue()))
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
      props.ref?.({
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
      const model = editor?.getModel()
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
    />
  )
}
