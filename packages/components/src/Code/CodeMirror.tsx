import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import 'client-only'
import { basicSetup } from 'codemirror'
import { createEffect, createSignal, onSettled } from 'solid-js'
import { pythonTools } from './codeMirrorPython'
import { githubLight } from './githubLight'
import type { EditorProps } from './index'
import { followSignature } from './python'

const compartment = new Compartment()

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

  const signatures = followSignature((signature) => props.onSignature?.(signature))
  onSettled(() => {
    if (container) {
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
        if (
          props.onSignature &&
          (update.docChanged || update.selectionSet || update.focusChanged)
        ) {
          const head = update.state.selection.main.head
          const at = update.state.doc.lineAt(head)
          signatures.follow(
            update.view.hasFocus
              ? { code: update.state.doc.toString(), line: at.number, column: head - at.from }
              : undefined,
          )
        }
      })
      editor = new EditorView({
        state: EditorState.create({
          doc: props.children,
          extensions: [
            basicSetup,
            githubLight,
            props.lang === 'python'
              ? python()
              : javascript({
                  typescript: props.lang === 'typescript' || props.lang === 'tsx',
                  jsx: props.lang === 'jsx' || props.lang === 'tsx',
                }),
            // An example to read, rather than code to write, gets no help, as in Monaco.
            props.lang === 'python' && !props.readOnly ? pythonTools({ math: props.math }) : [],
            onChange,
            compartment.of(EditorState.readOnly.of(props.readOnly === true)),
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
      props.onReady?.()
    }
    return () => {
      signatures.stop()
      editor?.destroy()
    }
  })

  return <div ref={container} class={props.class ?? 'my-0 shadow-sm'} />
}
