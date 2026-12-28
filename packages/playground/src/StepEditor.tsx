import { CODE_PADDING, LINE_NUMBERS } from '@learning/components/src/Code/frame'
import { CODE_THEME } from '@learning/components/src/Code/highlighter'
import { colourMonaco, setUpMonaco } from '@learning/components/src/Code/monacoSetup'
import { describeKeyword, describeText, listKeywords, listTexts } from '@learning/step/keywords'
import { activateAutoInsertion, activateMarkers, registerProviders } from '@volar/monaco'
import type { WorkerLanguageService } from '@volar/monaco/worker'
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
// The platform's sources, which a definition opens (`openSources`).
monaco.languages.register({ id: 'tsx' })
const colours = colourMonaco(['step'])

const listModels = () =>
  monaco.editor
    .getModels()
    .filter((model) => model.getLanguageId() === 'step')
    .map((model) => model.uri)

/** What the worker answers with places, maybe in other files. */
const LOCATING = new Set([
  'getDefinition',
  'getTypeDefinition',
  'getImplementations',
  'getReferences',
])

/**
 * The places a definition or a reference leads to, each in a file Monaco has a model of,
 * which it makes for a file of the platform, as VS Code opens it: Monaco shows only a file it has one of.
 * Those in no file it can show, such as the code a `.step` file compiles to, are left out.
 */
function openSources(places: unknown, files: Record<string, string>): unknown {
  if (!Array.isArray(places)) return places
  return (places as { targetUri?: string; uri?: string }[]).filter((place) => {
    const address = place.targetUri ?? place.uri
    if (!address) return false
    const uri = monaco.Uri.parse(address)
    if (monaco.editor.getModel(uri)) return true
    const text = files[uri.path.slice(1)]
    if (text === undefined) return false
    monaco.editor.createModel(text, 'tsx', uri)
    return true
  })
}

/** The worker, whose places lead to files that Monaco can show (`openSources`). */
function openingSources(
  client: monaco.editor.MonacoWebWorker<WorkerLanguageService>,
  files: Record<string, string>,
): monaco.editor.MonacoWebWorker<WorkerLanguageService> {
  // One for each service: Volar numbers the requests of each, to cancel them, by the object it is given.
  const wrapped = new WeakMap<WorkerLanguageService, WorkerLanguageService>()
  const wrap = (service: WorkerLanguageService) => {
    let opening = wrapped.get(service)
    if (!opening) {
      opening = new Proxy(service, {
        get(target, method) {
          const value: unknown = Reflect.get(target, method)
          if (typeof value !== 'function' || typeof method !== 'string' || !LOCATING.has(method))
            return value
          return async (...args: unknown[]) =>
            openSources(await (value as (...args: unknown[]) => unknown).apply(target, args), files)
        },
      })
      wrapped.set(service, opening)
    }
    return opening
  }
  return {
    dispose: () => client.dispose(),
    getProxy: async () => wrap(await client.getProxy()),
    withSyncedResources: async (resources) => wrap(await client.withSyncedResources(resources)),
  }
}

let started: Promise<void> | undefined
/**
 * The language server of `.step` files that VS Code runs, in a worker (`step.worker.ts`):
 * TypeScript's completions, hovers, signatures, definitions and mistakes in the code each file compiles to,
 * with the compiler's own, as VS Code shows them.
 * The worker's first message, after Monaco's, gives it the platform's types, as Monaco's TypeScript gets its settings.
 */
function startLanguageServer() {
  started ??= (async () => {
    const [{ default: types }, { default: StepWorker }] = await Promise.all([
      import('virtual:playground-types'),
      import('./step.worker?worker'),
    ])
    const worker = new StepWorker()
    worker.postMessage('ignore')
    worker.postMessage(types)
    const client = openingSources(
      monaco.editor.createWebWorker<WorkerLanguageService>({ worker, keepIdleModels: true }),
      types.files,
    )
    activateMarkers(client, ['step'], 'step', listModels, monaco.editor)
    activateAutoInsertion(client, ['step'], listModels, monaco.editor)
    await registerProviders(client, ['step'], listModels, monaco.languages)
  })()
  return started
}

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
