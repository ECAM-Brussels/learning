import type { JavaScriptFramework } from '@learning/repl'
import { shikiToMonaco } from '@shikijs/monaco'
import 'client-only'
import { debounce } from 'es-toolkit'
import * as monaco from 'monaco-editor'
import { createEffect, createSignal, deep, onSettled } from 'solid-js'
import { CODE_PADDING, highlightedLine, LINE_NUMBERS } from './frame'
import { CODE_THEME, loadHighlighter, loadLanguage } from './highlighter'
import type { CodeLang, EditorProps } from './index'
import { findSignature, registerPython } from './python'
import { lintPython } from './pythonLint'
import {
  apiFiles,
  collectTypes,
  editorFolder,
  FRAMEWORK_PACKAGES,
  JSX_IMPORT_SOURCE,
} from './types'

self.MonacoEnvironment = {
  getWorker: async function (workerId, label) {
    let worker

    switch (label) {
      case 'json':
        worker = await import('monaco-editor/language/json/json.worker?worker')
        break
      case 'css':
      case 'scss':
      case 'less':
        worker = await import('monaco-editor/language/css/css.worker?worker')
        break
      case 'html':
      case 'handlebars':
      case 'razor':
        worker = await import('monaco-editor/language/html/html.worker?worker')
        break
      case 'typescript':
      case 'javascript':
        worker = await import('monaco-editor/language/typescript/ts.worker?worker')
        break
      default:
        worker = await import('monaco-editor/editor/editor.worker?worker')
    }

    return new worker.default()
  },
}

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

// Shiki colours the code, as it does the code shown highlighted, rather than Monaco's own grammars.
const colours = Promise.all(['python', 'javascript', 'typescript'].map(loadLanguage))
  .then(loadHighlighter)
  .then((highlighter) => shikiToMonaco(highlighter, monaco))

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
const LANGUAGES: Record<CodeLang, [language: string, extension: string]> = {
  python: ['python', 'py'],
  javascript: ['javascript', 'js'],
  typescript: ['typescript', 'ts'],
  jsx: ['javascript', 'jsx'],
  tsx: ['typescript', 'tsx'],
}
let models = 0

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
  let asked = 0
  const showSignature = debounce(async () => {
    const position = editor?.getPosition()
    const ask = ++asked
    if (!editor?.hasTextFocus() || !position) return props.onSignature?.(undefined)
    const signature = await findSignature(
      editor.getValue(),
      position.lineNumber,
      position.column - 1,
    )
    if (ask === asked) props.onSignature?.(signature)
  }, 100)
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

  let visible = false
  let mounting = false
  // Once: an editor that mounts again, as it comes back on screen, leaves the focus where it is.
  let start = props.start
  async function mount() {
    if (editor || mounting || !container) return
    mounting = true
    await colours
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
      monaco.Uri.parse(`file://${folder}/${number}.${extension}`),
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
      fontSize: parseFloat(font.fontSize),
      lineHeight: parseFloat(font.lineHeight),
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
        alwaysConsumeMouseWheel: false,
        vertical: 'hidden',
        horizontalScrollbarSize: CODE_PADDING - 2,
      },
      readOnly: props.readOnly ?? false,
      // Jedi completes Python: words of the page would only repeat its names.
      ...(props.lang === 'python' ? { wordBasedSuggestions: 'off' as const } : {}),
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
    editor.onDidContentSizeChange(({ contentHeight }) => {
      container.style.height = `${contentHeight}px`
      editor!.layout()
    })
    decorations = editor.createDecorationsCollection()
    highlight(props.highlight)
    container.style.height = `${editor.getContentHeight()}px`
    editor.layout()
    if (start) {
      editor.setPosition({ lineNumber: start.line, column: start.column })
      editor.focus()
      start = undefined
    }
    props.onReady?.()
  }

  function unmount() {
    const model = editor?.getModel()
    lint?.dispose()
    lint = undefined
    showSignature.cancel()
    asked++
    editor?.dispose()
    model?.dispose()
    editor = undefined
  }

  onSettled(() => {
    if (!container) return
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
