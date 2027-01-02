import { Code, type CodeIssue, type EditorTools } from '@learning/components'
import 'client-only'
import type { EditorError } from './editorErrors'

/**
 * A `.step` file in the editor that `Code` chooses: Monaco colours, completes, checks and describes it on hover as VS Code does,
 * by the same language server (`startLanguageServer`), and CodeMirror completes its keywords and underlines the server's mistakes.
 * Its address is `path`, such as `/playground/<page>/Factor.step`:
 * the language server reads the files of one folder as those of one page, which import each other.
 */
export default function StepEditor(props: {
  path: string
  value: string
  onChange: (value: string) => void
  issues?: readonly CodeIssue[]
  /** The errors the language server finds, as they change: only Monaco asks it, not the phones' editor. */
  onErrors?: (errors: EditorError[]) => void
}) {
  const tools: EditorTools = {
    async monaco() {
      const [{ startLanguageServer, writePlusMinus }, { watchErrors }] = await Promise.all([
        import('./stepServer'),
        import('./editorErrors'),
      ])
      return (editor) => {
        const errors = watchErrors(editor, (found) => props.onErrors?.(found))
        // It finds the file's model by its address: nothing to do for each editor.
        void startLanguageServer()
        const writing = writePlusMinus(editor)
        return () => {
          errors.dispose()
          writing.dispose()
        }
      }
    },
    codemirror: async () => (await import('./codeMirror')).helpWith('step'),
  }
  return (
    <Code
      lang="step"
      pane="fill"
      path={props.path}
      issues={props.issues}
      tools={tools}
      onChange={(value) => props.onChange(value)}
    >
      {props.value}
    </Code>
  )
}
