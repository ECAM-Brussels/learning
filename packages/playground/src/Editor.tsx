import { Code, type CodeIssue, type EditorHandle, type EditorTools } from '@learning/components'
import 'client-only'
import { createEffect, untrack } from 'solid-js'
import type { EditorError } from './editorErrors'

/**
 * The source of a page of the playground, as MDX, in the editor that `Code` chooses:
 * what is wrong in it is underlined, and `<` completes the components it may use.
 * It fills the box it is in, or grows with its text (`grow`), as an example of the documentation does.
 */
export default function Editor(props: {
  value: string
  onChange: (value: string) => void
  issues?: readonly CodeIssue[]
  /** The TypeScript that each `.step` file of the page compiles to, by its name, which its code may import. */
  declarations?: Record<string, string>
  grow?: boolean
  onHandle?: (handle: EditorHandle) => void
  /** The errors the editor finds itself, as they change: only Monaco does, not the phones' editor. */
  onErrors?: (errors: EditorError[]) => void
  /** The line at the top of the editor, counted from 0, as it scrolls. */
  onTopLine?: (line: number) => void
  /**
   * The page's address in the editor, `/playground/<page>/index.mdx`, beside its `.step` files (`StepEditor`),
   * which its `step` blocks may import.
   */
  path?: string
}) {
  let declare: ((declarations: Record<string, string>) => void) | undefined
  const tools: EditorTools = {
    async monaco() {
      const [{ helpWithPage }, { watchErrors }] = await Promise.all([
        import('./pageMonaco'),
        import('./editorErrors'),
      ])
      return (editor) => {
        const errors = watchErrors(editor, (found) => props.onErrors?.(found))
        const help = helpWithPage(editor)
        // Those found while Monaco loaded: the effect below gives it the next ones.
        help.declare(untrack(() => props.declarations ?? {}))
        declare = (declarations) => help.declare(declarations)
        return () => {
          declare = undefined
          errors.dispose()
          help.stop()
        }
      }
    },
    codemirror: async () => (await import('./codeMirror')).helpWith('mdx'),
  }
  createEffect(
    () => props.declarations ?? {},
    (declarations) => declare?.(declarations),
  )
  return (
    <Code
      lang="mdx"
      pane={props.grow ? 'grow' : 'fill'}
      path={props.path}
      issues={props.issues}
      tools={tools}
      onChange={(value) => props.onChange(value)}
      onHandle={(handle) => props.onHandle?.(handle)}
      onTopLine={(line) => props.onTopLine?.(line)}
    >
      {props.value}
    </Code>
  )
}
