import { CODE_PADDING, LINE_NUMBERS } from '@learning/components/src/Code/frame'
import { CODE_THEME } from '@learning/components/src/Code/highlighter'
import { colourMonaco, setUpMonaco } from '@learning/components/src/Code/monacoSetup'
import 'client-only'
import * as monaco from 'monaco-editor'
import { createEffect, createSignal, onSettled, Show, untrack } from 'solid-js'
import { CodeSkeleton } from './Loading'
import type { Issue } from './tree'

setUpMonaco()
// Monaco knows no `.step` language: Shiki colours only those it knows.
monaco.languages.register({ id: 'step', extensions: ['.step'] })
monaco.languages.setLanguageConfiguration('step', {
  comments: { lineComment: '//', blockComment: ['/*', '*/'] },
  brackets: [
    ['{', '}'],
    ['[', ']'],
    ['(', ')'],
  ],
})
const colours = colourMonaco(['step'])

/**
 * A `.step` file in Monaco, coloured as VS Code colours it, with what the compiler finds wrong in it (`issues`).
 * Unlike a page's editor (`Editor.tsx`), it doesn't ask TypeScript about the file.
 */
export default function StepEditor(props: {
  value: string
  onChange: (value: string) => void
  issues: Issue[]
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
      'step',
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
  createEffect(() => props.issues, mark)

  onSettled(() => {
    let disposed = false
    void colours.then(() => {
      if (disposed) return
      const font = getComputedStyle(container)
      editor = monaco.editor.create(container, {
        // The source as it is now: the effect above follows it from here.
        value: untrack(() => props.value),
        language: 'step',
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
      editor.onDidChangeModelContent(() => props.onChange(editor!.getValue()))
      // Those found while Monaco loaded: the effect above marks the next ones.
      mark(untrack(() => props.issues))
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
