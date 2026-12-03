import * as monaco from 'monaco-editor'
import { createEffect, createSignal, deep, onSettled } from 'solid-js'
import type { EditorProps } from './index'

self.MonacoEnvironment = {
  getWorker: async function (workerId, label) {
    let worker

    switch (label) {
      case 'json':
        worker = await import('monaco-editor/esm/vs/language/json/json.worker?worker')
        break
      case 'css':
      case 'scss':
      case 'less':
        worker = await import('monaco-editor/esm/vs/language/css/css.worker?worker')
        break
      case 'html':
      case 'handlebars':
      case 'razor':
        worker = await import('monaco-editor/esm/vs/language/html/html.worker?worker')
        break
      case 'typescript':
      case 'javascript':
        worker = await import('monaco-editor/esm/vs/language/typescript/ts.worker?worker')
        break
      default:
        worker = await import('monaco-editor/esm/vs/editor/editor.worker?worker')
    }

    return new worker.default()
  },
}

// Each editor of a page is a file of its own, as a module, rather than a script sharing names with the others:
// two exercises can then both define `carre`, and top-level `await` is allowed.
// Modules from npm are loaded from esm.sh when the code runs: Monaco can't find their types.
for (const defaults of [
  monaco.typescript.typescriptDefaults,
  monaco.typescript.javascriptDefaults,
]) {
  defaults.setCompilerOptions({
    ...defaults.getCompilerOptions(),
    moduleDetection: 3,
    module: monaco.typescript.ModuleKind.ESNext,
    target: monaco.typescript.ScriptTarget.ESNext,
  })
  defaults.setDiagnosticsOptions({
    ...defaults.getDiagnosticsOptions(),
    diagnosticCodesToIgnore: [2307, 2792, 7016],
  })
}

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
      if (editor) monaco.editor.setModelLanguage(editor.getModel()!, lang)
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
            className: 'bg-sky-100 bg-opacity-50',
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

  function mount() {
    if (editor || !container) return
    editor = monaco.editor.create(container, {
      value: value(),
      language: props.lang,
      automaticLayout: true,
      minimap: { enabled: false },
      scrollbar: {
        alwaysConsumeMouseWheel: false,
      },
      readOnly: props.readOnly ?? false,
      // A deck's slide is 1920 pixels wide: Monaco's default size would be unreadable once projected.
      // 32 pixels, as the slide's code blocks.
      ...(container.closest('.reveal') ? { fontSize: 32 } : {}),
    })
    editor.onDidChangeModelContent(() => setValue(editor!.getValue()))
    editor.updateOptions({ scrollBeyondLastLine: false })
    editor.onDidContentSizeChange(({ contentHeight }) => {
      container.style.height = `${contentHeight + 18}px`
      editor!.layout()
    })
    decorations = editor.createDecorationsCollection()
    highlight(props.highlight)
  }

  function unmount() {
    editor?.dispose()
    editor = undefined
  }

  onSettled(() => {
    if (!container) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) mount()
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
  return <div ref={container} id="container" class={props.class ?? 'my-0 shadow'} />
}
