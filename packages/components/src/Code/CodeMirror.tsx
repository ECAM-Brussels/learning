import { snippet } from '@codemirror/autocomplete'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import 'client-only'
import { basicSetup } from 'codemirror'
import { createEffect, createSignal, onSettled, untrack } from 'solid-js'
import { shikiColours } from './codeMirrorColours'
import { findOffset, issuesExtension, showIssues } from './codeMirrorIssues'
import { pythonTools } from './codeMirrorPython'
import { toCodeMirrorSnippet } from './codeMirrorSnippet'
import { CODE_PADDING } from './frame'
import { githubLight } from './githubLight'
import { isText, type EditorProps } from './index'
import { followSignature } from './python'
import type { EditorHandle } from './tools'

const compartment = new Compartment()

function readLanguage({ lang, readOnly, math }: EditorProps): Extension {
  // Text more than code: its lines go on below.
  if (isText(lang)) return [shikiColours(lang), EditorView.lineWrapping]
  if (lang === 'python')
    // An example to read, rather than code to write, gets no help, as in Monaco.
    return [python(), readOnly ? [] : pythonTools({ math })]
  return javascript({
    typescript: lang === 'typescript' || lang === 'tsx',
    jsx: lang === 'jsx' || lang === 'tsx',
  })
}

/** What the page around the editor may ask it, as Monaco answers it. */
const createHandle = (view: EditorView): EditorHandle => ({
  insert(template) {
    const { doc, selection } = view.state
    const line = doc.lineAt(selection.main.head)
    const empty = line.text.trim() === ''
    const written = toCodeMirrorSnippet(template)
    view.focus()
    snippet(empty ? `${written}\n` : `\n\n${written}\n`)(
      view,
      null,
      empty ? line.from : line.to,
      line.to,
    )
    view.dispatch({ scrollIntoView: true })
  },
  reveal(line) {
    const at = findOffset(view.state.doc, { line, column: 1 })
    view.dispatch({
      selection: { anchor: at },
      effects: EditorView.scrollIntoView(at, { y: 'start', yMargin: 40 }),
    })
    view.focus()
  },
})

export default function CodeMirror(props: EditorProps) {
  let container: HTMLDivElement | undefined
  let editor: EditorView | undefined
  const [value, setValue] = createSignal(() => props.children)

  createEffect(value, (value) => {
    if (editor?.state.doc.toString() !== value) {
      editor?.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } })
    } else {
      props.onChange?.(value)
    }
  })

  createEffect(
    () => props.readOnly,
    (readOnly) => {
      editor?.dispatch({
        effects: compartment.reconfigure(EditorState.readOnly.of(readOnly === true)),
      })
    },
  )

  createEffect(
    () => props.issues ?? [],
    (issues) => {
      if (editor) showIssues(editor, issues)
    },
  )

  const signatures = followSignature((signature) => props.onSignature?.(signature))
  /** Starts the editor on the code as it is then: the effects above follow it from there. */
  function mount(tools: Extension) {
    if (!container) return
    let cursorLine = 0
    const onChange = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        setValue(update.state.doc.toString())
      }
      const line = update.state.doc.lineAt(update.state.selection.main.head).number
      if (line !== cursorLine) {
        cursorLine = line
        props.onCursorLine?.(line)
      }
      if (props.onSignature && (update.docChanged || update.selectionSet || update.focusChanged)) {
        const head = update.state.selection.main.head
        const at = update.state.doc.lineAt(head)
        signatures.follow(
          update.view.hasFocus
            ? { code: update.state.doc.toString(), line: at.number, column: head - at.from }
            : undefined,
        )
      }
    })
    const showTop = (view: EditorView) => {
      const top = view.lineBlockAtHeight(Math.max(0, view.scrollDOM.scrollTop - CODE_PADDING))
      props.onTopLine?.(view.state.doc.lineAt(top.from).number - 1)
    }
    const fills = props.pane === 'fill'
    editor = new EditorView({
      state: EditorState.create({
        doc: value(),
        extensions: [
          // First, as the first extension that handles a key or an indentation wins.
          tools,
          basicSetup,
          githubLight,
          readLanguage(props),
          issuesExtension,
          onChange,
          compartment.of(EditorState.readOnly.of(props.readOnly === true)),
          fills
            ? [
                EditorView.theme({ '&': { height: '100%' }, '.cm-scroller': { overflow: 'auto' } }),
                EditorView.domEventObservers({ scroll: (_, view) => showTop(view) }),
              ]
            : [],
        ],
      }),
      parent: container,
    })
    if (props.start) {
      const line = editor.state.doc.line(Math.min(props.start.line, editor.state.doc.lines))
      editor.dispatch({
        selection: { anchor: Math.min(line.from + props.start.column - 1, line.to) },
      })
      editor.focus()
    }
    if (props.issues) showIssues(editor, props.issues)
    if (fills) showTop(editor)
    props.onHandle?.(createHandle(editor))
    props.onReady?.()
  }

  onSettled(() => {
    let closed = false
    const loading = props.tools?.codemirror?.()
    if (loading) {
      void loading.then((tools) => {
        if (!closed) untrack(() => mount(tools))
      })
    } else mount([])
    return () => {
      closed = true
      signatures.stop()
      editor?.destroy()
    }
  })

  return <div ref={container} class={props.class ?? 'my-0 shadow-sm'} />
}
