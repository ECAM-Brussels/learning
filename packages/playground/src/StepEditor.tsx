import { CODE_PADDING, LINE_NUMBERS } from '@learning/components/src/Code/frame'
import { CODE_THEME } from '@learning/components/src/Code/highlighter'
import { colourMonaco, setUpMonaco } from '@learning/components/src/Code/monacoSetup'
import { describeKeyword, describeText } from '@learning/step/keywords'
import 'client-only'
import * as monaco from 'monaco-editor'
import { createEffect, createSignal, onSettled, Show, untrack } from 'solid-js'
import { shortenType } from './explain'
import { CodeSkeleton } from './Loading'
import type { Issue, StepCode } from './tree'
import { loadTypes } from './typescript'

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

/** The TypeScript a `.step` file compiles to, with the source it compiled. */
type Generated = StepCode & { source: string }

/**
 * Written above the compiled code: Monaco's worker resolves the module that JSX's types come from
 * only once a file imports it.
 */
const PRELUDE = "import type {} from '@solidjs/web/jsx-runtime'\n"

/** Each editor's compiled file, and the model of TypeScript's that holds it, by the address of the editor's model. */
const compiledFiles = new Map<
  string,
  { generated: () => Generated | undefined; model: monaco.editor.ITextModel }
>()
let files = 0

type Part = { text: string }
const join = (parts: Part[] | undefined) => (parts ?? []).map((part) => part.text).join('')

/** Where a place of the file is in its code, when the code copies it, as it does a name. */
function toCode(generated: StepCode, offset: number) {
  const segment = generated.segments.find((s) => s.src <= offset && offset < s.src + s.length)
  return segment && segment.gen + offset - segment.src
}

/** Where a place of the code is in the file, when it is copied from it. */
function toFile(generated: StepCode, offset: number) {
  const segment = generated.segments.find((s) => s.gen <= offset && offset <= s.gen + s.length)
  return segment && segment.src + offset - segment.gen
}

/**
 * What TypeScript knows of the name at `offset` of a `.step` file, as VS Code shows it:
 * its type, its documentation and its tags, such as the `@example` of a function of `@learning/core`.
 */
async function describeName(
  model: monaco.editor.ITextModel,
  offset: number,
): Promise<monaco.languages.Hover | undefined> {
  const file = compiledFiles.get(model.uri.toString())
  const generated = file?.generated()
  // The code of an older source: its places are no longer the file's.
  if (!file || generated?.source !== model.getValue()) return undefined
  const at = toCode(generated, offset)
  if (at === undefined) return undefined
  await loadTypes()
  const worker = await (await monaco.typescript.getTypeScriptWorker())(file.model.uri)
  const info = (await worker.getQuickInfoAtPosition(
    file.model.uri.toString(),
    PRELUDE.length + at,
  )) as
    | {
        displayParts?: Part[]
        documentation?: Part[]
        tags?: { name: string; text?: Part[] }[]
        textSpan: { start: number; length: number }
      }
    | undefined
  if (!info) return undefined
  const start = toFile(generated, info.textSpan.start - PRELUDE.length)
  const end = toFile(generated, info.textSpan.start - PRELUDE.length + info.textSpan.length)
  const tags = (info.tags ?? []).map((tag) =>
    tag.name === 'example'
      ? `*@example*\n\`\`\`tsx\n${join(tag.text)}\n\`\`\``
      : `*@${tag.name}* ${join(tag.text)}`,
  )
  return {
    contents: [
      { value: `\`\`\`typescript\n${shortenType(join(info.displayParts))}\n\`\`\`` },
      { value: [join(info.documentation), ...tags].filter(Boolean).join('\n\n') },
    ],
    range:
      start === undefined || end === undefined
        ? undefined
        : monaco.Range.fromPositions(model.getPositionAt(start), model.getPositionAt(end)),
  }
}

let configured = false
/**
 * Hovers in `.step` files, as VS Code's extension gives them:
 * what a keyword does and what a shared text says (`@learning/step/keywords`),
 * otherwise what TypeScript knows of a name, in the code the file compiles to.
 */
function configureStep() {
  if (configured) return
  configured = true
  monaco.languages.registerHoverProvider('step', {
    provideHover(model, position) {
      const source = model.getValue()
      const offset = model.getOffsetAt(position)
      const described = describeKeyword(source, offset) ?? describeText(source, offset)
      if (!described) return describeName(model, offset)
      return {
        contents: [{ value: described.text }],
        range: monaco.Range.fromPositions(
          model.getPositionAt(described.start),
          model.getPositionAt(described.end),
        ),
      }
    },
  })
}

/**
 * A `.step` file in Monaco, coloured as VS Code colours it, with what the compiler finds wrong in it (`issues`)
 * and, on hover, what a keyword does or what TypeScript knows of a name, in the code it compiles to (`generated`).
 * Unlike a page's editor (`Editor.tsx`), it marks none of TypeScript's mistakes.
 */
export default function StepEditor(props: {
  value: string
  onChange: (value: string) => void
  issues: Issue[]
  generated: Generated | undefined
}) {
  let container!: HTMLDivElement
  let editor: monaco.editor.IStandaloneCodeEditor | undefined
  void loadTypes()
  const code = monaco.editor.createModel(
    '',
    'typescript',
    monaco.Uri.parse(`file:///playground/step-${++files}.tsx`),
  )
  createEffect(
    () => props.generated?.code,
    (text) => {
      if (text !== undefined && code.getValue() !== PRELUDE + text) code.setValue(PRELUDE + text)
    },
  )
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
      configureStep()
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
      compiledFiles.set(editor.getModel()!.uri.toString(), {
        generated: () => props.generated,
        model: code,
      })
      editor.onDidChangeModelContent(() => props.onChange(editor!.getValue()))
      // Those found while Monaco loaded: the effect above marks the next ones.
      mark(untrack(() => props.issues))
    })
    return () => {
      disposed = true
      const model = editor?.getModel()
      if (model) compiledFiles.delete(model.uri.toString())
      editor?.dispose()
      model?.dispose()
      code.dispose()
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
