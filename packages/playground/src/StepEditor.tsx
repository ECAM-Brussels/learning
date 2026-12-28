import { CODE_PADDING, LINE_NUMBERS } from '@learning/components/src/Code/frame'
import { CODE_THEME } from '@learning/components/src/Code/highlighter'
import { colourMonaco, setUpMonaco } from '@learning/components/src/Code/monacoSetup'
import { describeKeyword, describeText, listKeywords, listTexts } from '@learning/step/keywords'
import 'client-only'
import * as monaco from 'monaco-editor'
import { createEffect, createSignal, onSettled, Show, untrack } from 'solid-js'
import { CodeSkeleton } from './Loading'
import { startLanguageServer } from './stepServer'
import type { Issue } from './tree'

setUpMonaco()
const colours = colourMonaco(['step'])

/** Its value's placeholders, as a snippet: `squareHint(side)` gives `squareHint(${1:side})`. */
const toSnippet = (signature: string) =>
  signature.replace(
    /\(([^()]*)\)/,
    (_, params: string) =>
      `(${params
        .split(',')
        .map((param, i) => `\${${i + 1}:${param.trim()}}`)
        .join(', ')})`,
  )

let configured = false
/**
 * What VS Code's extension adds to the language server (`packages/vscode/src/extension.ts`):
 * what a keyword does and what a shared text says on hover (`@learning/step/keywords`),
 * the keywords a line may start with, and the texts after `#`.
 */
function configureStep() {
  if (configured) return
  configured = true
  monaco.languages.registerHoverProvider('step', {
    provideHover(model, position) {
      const source = model.getValue()
      const offset = model.getOffsetAt(position)
      const described = describeKeyword(source, offset) ?? describeText(source, offset)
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
  monaco.languages.registerCompletionItemProvider('step', {
    triggerCharacters: ['#'],
    provideCompletionItems(model, position) {
      const line = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
      const word = model.getWordUntilPosition(position)
      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      )
      // After `#`, the texts the file shares, which TypeScript doesn't know: the language server offers the rest.
      if (/(?:^|[^\\])#\w*$/.test(line))
        return {
          suggestions: listTexts(model.getValue()).map((text) => ({
            label: text.signature,
            kind: monaco.languages.CompletionItemKind.Text,
            insertText: toSnippet(text.signature),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: { value: `${text.doc ?? ''}\n\n${text.said}` },
            range,
          })),
        }
      if (!/^\s*[a-z]*$/.test(line)) return undefined
      return {
        suggestions: listKeywords(model.getValue(), model.getOffsetAt(position)).map((keyword) => ({
          label: keyword.name,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: keyword.name,
          documentation: { value: keyword.summary },
          range,
        })),
      }
    },
  })
}

/**
 * A `.step` file in Monaco, coloured, completed, checked and described on hover as VS Code does,
 * by the same language server (`startLanguageServer`).
 * Its address is `path`, such as `/playground/<page>/Factor.step`:
 * the language server reads the files of one folder as those of one page, which import each other.
 * `issues` are what the server finds that the language server doesn't, such as a module the frame doesn't have.
 */
export default function StepEditor(props: {
  path: string
  value: string
  onChange: (value: string) => void
  issues?: Issue[]
}) {
  let container!: HTMLDivElement
  let editor: monaco.editor.IStandaloneCodeEditor | undefined
  const [loaded, setLoaded] = createSignal(false, { name: 'step-editor-loaded' })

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
      configureStep()
      const font = getComputedStyle(container)
      editor = monaco.editor.create(container, {
        // The source as it is now: the effect above follows it from here.
        // A file of its own, `.step`, which the language server reads as one.
        model: monaco.editor.createModel(
          untrack(() => props.value),
          'step',
          monaco.Uri.file(untrack(() => props.path)),
        ),
        theme: CODE_THEME,
        fontFamily: font.fontFamily,
        fontSize: Number.parseFloat(font.fontSize),
        lineHeight: Number.parseFloat(font.lineHeight),
        padding: { top: CODE_PADDING, bottom: CODE_PADDING },
        lineNumbersMinChars: LINE_NUMBERS.minDigits,
        lineDecorationsWidth: LINE_NUMBERS.gap,
        glyphMargin: false,
        tabSize: 2,
        wordWrap: 'on',
        wrappingIndent: 'same',
        minimap: { enabled: false },
        automaticLayout: true,
        fixedOverflowWidgets: true,
        scrollBeyondLastLine: false,
        renderLineHighlightOnlyWhenFocus: true,
        overviewRulerLanes: 0,
        hover: { above: false },
        wordBasedSuggestions: 'off',
        // French typography puts them before `:`, `?` and `!`.
        unicodeHighlight: { allowedCharacters: { '\u00a0': true, '\u202f': true } },
      })
      setLoaded(true)
      void startLanguageServer()
      editor.onDidChangeModelContent(() => props.onChange(editor!.getValue()))
      // Those found while Monaco loaded: the effect above marks the next ones.
      mark(untrack(() => props.issues ?? []))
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
      class="h-full bg-white font-mono text-sm/normal [&_.monaco-editor]:[--vscode-editor-background:var(--color-white)]! [&_.monaco-editor]:[--vscode-editorGutter-background:var(--color-white)]!"
    >
      {/* Until Monaco is there, which then adds its own elements beside it. */}
      <Show when={!loaded()}>
        <CodeSkeleton />
      </Show>
    </div>
  )
}
