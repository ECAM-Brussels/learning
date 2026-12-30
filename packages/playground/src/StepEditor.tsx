import { Code, type CodeIssue, type EditorTools } from '@learning/components'
import 'client-only'

const tools: EditorTools = {
  // The language server finds the file's model by its address: nothing to do for each editor.
  async monaco() {
    const { startLanguageServer } = await import('./stepServer')
    return () => {
      void startLanguageServer()
      return () => undefined
    }
  },
  codemirror: async () => (await import('./codeMirror')).helpWith('step'),
}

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
}) {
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
