import type { JavaScriptFramework } from '@learning/repl'
import 'client-only'
import * as monaco from 'monaco-editor'
import { createEffect, createSignal, deep, onSettled, untrack } from 'solid-js'
import { CODE_PADDING, highlightedLine, LINE_NUMBERS } from './frame'
import { CODE_THEME } from './highlighter'
import { isText, type EditorLang, type EditorProps } from './index'
import { colourMonaco, setUpMonaco } from './monacoSetup'
import { followSignature, registerPython } from './python'
import { lintPython } from './pythonLint'
import type { CodeIssue, EditorHandle } from './tools'
import {
  apiFiles,
  collectTypes,
  editorFolder,
  FRAMEWORK_PACKAGES,
  JSX_IMPORT_SOURCE,
} from './types'

setUpMonaco()

// Each editor of a page is a file of its own, as a module, rather than a script sharing names with the others:
// two exercises can then both define `carre`, and top-level `await` is allowed.
// Modules from npm are loaded from esm.sh when the code runs: Monaco only knows the types of Solid and React.
// While those load, or if they can't, JSX shouldn't be all errors (2875, 7026).
const DEFAULTS = [monaco.typescript.typescriptDefaults, monaco.typescript.javascriptDefaults]
for (const defaults of DEFAULTS) {
  defaults.setCompilerOptions({
    ...defaults.getCompilerOptions(),
    moduleDetection: 3,
    module: monaco.typescript.ModuleKind.ESNext,
    target: monaco.typescript.ScriptTarget.ESNext,
    // Bundler: Solid's packages give their types through `exports`.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-assignment -- Monaco's enum stops at NodeJs, its TypeScript doesn't.
    moduleResolution: 100 as monaco.typescript.ModuleResolutionKind,
    jsx: monaco.typescript.JsxEmit.ReactJSX,
  })
  defaults.setDiagnosticsOptions({
    ...defaults.getDiagnosticsOptions(),
    diagnosticCodesToIgnore: [2307, 2792, 7016, 2875, 7026],
  })
}

// Monaco knows no `.step` language: Shiki colours only those it knows.
monaco.languages.register({ id: 'step', extensions: ['.step'] })

const coloured = new Map<string, Promise<void>>()
/** Shiki colours the code, as it does the code shown highlighted, rather than Monaco's own grammars. */
function colour(lang: EditorLang) {
  // A page's grammar holds those of its blocks, which most pages with an editor have no use for.
  const languages = isText(lang) ? [lang] : ['python', 'javascript', 'typescript']
  const key = languages.join()
  if (!coloured.has(key)) coloured.set(key, colourMonaco(languages))
  return coloured.get(key)!
}

const typesLoaded = new Set<JavaScriptFramework>()
/**
 * Gives Monaco the types of a framework, fetched once per page, and compiles JSX for it.
 * JSX takes the framework of the last editor shown: a page that mixes Solid and React
 * types the elements of one of them as the other's.
 */
function useFramework(framework: JavaScriptFramework) {
  for (const defaults of DEFAULTS) {
    defaults.setCompilerOptions({
      ...defaults.getCompilerOptions(),
      jsxImportSource: JSX_IMPORT_SOURCE[framework],
    })
  }
  if (typesLoaded.has(framework)) return
  typesLoaded.add(framework)
  const fetchText = async (url: string) => {
    const response = await fetch(url)
    return response.ok ? response.text() : undefined
  }
  collectTypes(FRAMEWORK_PACKAGES[framework], fetchText, JSX_IMPORT_SOURCE[framework]).then(
    (files) => {
      for (const [path, text] of files) {
        for (const defaults of DEFAULTS) defaults.addExtraLib(text, `file://${path}`)
      }
    },
    () => typesLoaded.delete(framework),
  )
}

/** Monaco's language, and the extension that tells TypeScript whether a file has JSX. */
const LANGUAGES: Record<EditorLang, [language: string, extension: string]> = {
  python: ['python', 'py'],
  javascript: ['javascript', 'js'],
  typescript: ['typescript', 'ts'],
  jsx: ['javascript', 'jsx'],
  tsx: ['typescript', 'tsx'],
  mdx: ['mdx', 'mdx'],
  step: ['step', 'step'],
}
let models = 0

/** What a page or a `.step` file asks of Monaco, text more than code. */
const TEXT_OPTIONS = {
  wordWrap: 'on',
  wrappingIndent: 'same',
  tabSize: 2,
  // Words of the page would only repeat its text.
  wordBasedSuggestions: 'off',
  // French typography puts them before `:`, `?` and `!`.
  unicodeHighlight: { allowedCharacters: { '\u00a0': true, '\u202f': true } },
} satisfies monaco.editor.IStandaloneEditorConstructionOptions

const toMarker = ({ message, severity, position }: CodeIssue): monaco.editor.IMarkerData => ({
  message,
  severity: severity === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
  startLineNumber: position.line,
  startColumn: position.column,
  endLineNumber: position.endLine,
  endColumn: position.endColumn,
})

/** What the page around the editor may ask it, as CodeMirror answers it. */
const createHandle = (editor: monaco.editor.IStandaloneCodeEditor): EditorHandle => ({
  reveal(line) {
    editor.revealLineNearTop(line)
    editor.setPosition({ lineNumber: line, column: 1 })
    editor.focus()
  },
  insert(snippet) {
    const model = editor.getModel()!
    const { lineNumber } = editor.getPosition()!
    const empty = model.getLineContent(lineNumber).trim() === ''
    const end = model.getLineMaxColumn(lineNumber)
    editor.setPosition({ lineNumber, column: empty ? 1 : end })
    editor.focus()
    const controller = editor.getContribution('snippetController2') as {
      insert: (template: string) => void
    } | null
    controller?.insert(empty ? `${snippet}\n` : `\n\n${snippet}\n`)
  },
})

/**
 * Display the Monaco editor (used in VSCode)
 *
 * For Python (`lang="python"`), the following props are available:
 * - `run`: whether to execute the code and display the output (default: `false`)
 * - `math`: whether to render Sympy math outputs using KaTeX (default: `false`)
 */
export default function Code(props: EditorProps) {
  let container: HTMLDivElement | undefined
  let editor: monaco.editor.IStandaloneCodeEditor | undefined
  let decorations: monaco.editor.IEditorDecorationsCollection | undefined
  let lint: monaco.IDisposable | undefined
  let stopTools: (() => void) | undefined
  const signatures = followSignature((signature) => props.onSignature?.(signature))
  function showSignature() {
    const position = editor?.getPosition()
    signatures.follow(
      editor?.hasTextFocus() && position
        ? { code: editor.getValue(), line: position.lineNumber, column: position.column - 1 }
        : undefined,
    )
  }
  const [value, setValue] = createSignal(() => props.children)

  createEffect(value, (value) => {
    if (editor?.getValue() !== value) {
      editor?.setValue(value)
    } else {
      props.onChange?.(value)
    }
  })
  createEffect(
    () => props.lang,
    (lang) => {
      if (editor) monaco.editor.setModelLanguage(editor.getModel()!, LANGUAGES[lang][0])
    },
  )
  createEffect(
    () => props.readOnly,
    (readOnly) => {
      if (editor) editor.updateOptions({ readOnly: readOnly ?? false })
    },
  )

  function highlight(lines: number[] = []) {
    decorations?.set(
      lines.map((line) => {
        line = line >= 0 ? line : value().split('\n').length - line
        return {
          range: new monaco.Range(line, 1, line, 1),
          options: {
            isWholeLine: true,
            className: highlightedLine,
          },
        }
      }),
    )
  }
  createEffect(
    // deep() fails on undefined, which most editors have.
    () => (props.highlight ? deep(props.highlight) : undefined),
    (lines) => {
      highlight(lines)
    },
  )

  function mark(issues: readonly CodeIssue[] = []) {
    const model = editor?.getModel()
    if (!model) return
    const found = issues.filter((issue) => !props.tools?.monaco || !issue.inEditor)
    monaco.editor.setModelMarkers(model, 'code', found.map(toMarker))
  }
  createEffect(() => props.issues, mark)

  let visible = false
  let mounting = false
  // Once: an editor that mounts again, as it comes back on screen, leaves the focus where it is.
  let start = props.start
  async function mount() {
    if (editor || mounting || !container) return
    mounting = true
    const [attachTools] = await Promise.all([props.tools?.monaco?.(), colour(props.lang)])
    mounting = false
    if (!visible) return
    const [language, extension] = LANGUAGES[props.lang]
    // Each editor a file of its own, at its own path, in its exercise's folder if it has one:
    // `./api` there is the exercise's server.
    const number = ++models
    const folder =
      props.path || props.api ? editorFolder(props.path ?? `editor-${number}`) : '/code'
    const model = monaco.editor.createModel(
      value(),
      language,
      // A page's or a `.step` file's own address, whose neighbours it imports.
      isText(props.lang)
        ? monaco.Uri.file(props.path ?? `/page-${number}/index.${extension}`)
        : monaco.Uri.parse(`file://${folder}/${number}.${extension}`),
    )
    // Brackets in the colour of the code around them, as highlighted code has them:
    // the editor's own option doesn't reach a model created apart.
    model.updateOptions({
      bracketColorizationOptions: { enabled: false, independentColorPoolPerBracketType: false },
    })
    if (props.api) {
      // Monaco replaces a file it already has at the same path.
      for (const [path, text] of apiFiles(folder, props.api)) {
        for (const defaults of DEFAULTS) defaults.addExtraLib(text, `file://${path}`)
      }
    }
    if (props.framework) useFramework(props.framework)
    if (props.lang === 'python') registerPython(monaco)
    // An example to read, rather than code to write, isn't underlined.
    if (props.lang === 'python' && !props.readOnly) {
      lint = lintPython(monaco, model, { math: props.math })
    }
    // The font is the box's, as is the highlighted code's: a deck's code is larger.
    const font = getComputedStyle(container)
    editor = monaco.editor.create(container, {
      model,
      theme: CODE_THEME,
      fontFamily: font.fontFamily,
      fontSize: Number.parseFloat(font.fontSize),
      lineHeight: Number.parseFloat(font.lineHeight),
      padding: { top: CODE_PADDING, bottom: CODE_PADDING },
      // Laid out as the highlighted code it replaces: line numbers, then the code.
      lineNumbersMinChars: LINE_NUMBERS.minDigits,
      lineDecorationsWidth: LINE_NUMBERS.gap,
      glyphMargin: false,
      folding: false,
      overviewRulerLanes: 0,
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      renderLineHighlightOnlyWhenFocus: true,
      // The box is narrower than a suggestion's details.
      fixedOverflowWidgets: true,
      // Above the line, as Monaco puts them, they cover the question on the first lines:
      // a name's help opens below it, and a call's signature shows in a bar above the code.
      hover: { above: false },
      parameterHints: { enabled: false },
      automaticLayout: true,
      minimap: { enabled: false },
      scrollbar: {
        alwaysConsumeMouseWheel: props.pane === 'fill',
        vertical: props.pane === 'fill' ? 'auto' : 'hidden',
        horizontalScrollbarSize: CODE_PADDING - 2,
      },
      readOnly: props.readOnly ?? false,
      // Jedi completes Python: words of the page would only repeat its names.
      ...(props.lang === 'python' ? { wordBasedSuggestions: 'off' as const } : {}),
      ...(isText(props.lang) ? TEXT_OPTIONS : {}),
    })
    editor.onDidChangeModelContent(() => setValue(editor!.getValue()))
    let cursorLine = 0
    editor.onDidChangeCursorPosition(({ position }) => {
      if (position.lineNumber === cursorLine) return
      cursorLine = position.lineNumber
      props.onCursorLine?.(cursorLine)
    })
    if (props.onSignature) {
      editor.onDidChangeCursorPosition(showSignature)
      editor.onDidFocusEditorText(showSignature)
      editor.onDidBlurEditorText(showSignature)
    }
    editor.updateOptions({ scrollBeyondLastLine: false })
    if (props.pane === 'fill') {
      const showTop = () =>
        props.onTopLine?.((editor!.getVisibleRanges()[0]?.startLineNumber ?? 1) - 1)
      editor.onDidScrollChange(showTop)
      showTop()
    } else {
      editor.onDidContentSizeChange(({ contentHeight }) => {
        container.style.height = `${contentHeight}px`
        editor!.layout()
      })
      container.style.height = `${editor.getContentHeight()}px`
    }
    decorations = editor.createDecorationsCollection()
    highlight(props.highlight)
    editor.layout()
    stopTools = attachTools?.(editor)
    mark(props.issues)
    if (start) {
      editor.setPosition({ lineNumber: start.line, column: start.column })
      editor.focus()
      start = undefined
    }
    props.onHandle?.(createHandle(editor))
    props.onReady?.()
  }

  function unmount() {
    const model = editor?.getModel()
    lint?.dispose()
    lint = undefined
    stopTools?.()
    stopTools = undefined
    signatures.stop()
    editor?.dispose()
    model?.dispose()
    editor = undefined
  }

  onSettled(() => {
    if (!container) return
    // One of a page's files, hidden while another shows: it keeps its undo history and its cursor,
    // and the language server reads it for the others.
    if (props.pane === 'fill') {
      visible = true
      void untrack(mount)
      return () => {
        visible = false
        unmount()
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? false
        if (visible) void mount()
        else unmount()
      },
      { rootMargin: '200px' },
    )
    observer.observe(container)
    return () => {
      observer.disconnect()
      unmount()
    }
  })
  return (
    <div
      ref={container}
      id="container"
      class={[
        // Unfocused, as in highlighted code, the cursor's line has no darker number. Monaco's styles aren't in a layer.
        '[&_.monaco-editor:not(.focused)_.active-line-number]:text-[#1b1f234d]!',
        '[&_.monaco-editor]:[--vscode-editor-background:var(--code-background)]! [&_.monaco-editor]:[--vscode-editorGutter-background:var(--code-background)]!',
        props.class ?? 'my-0 shadow-sm',
      ]}
    />
  )
}
