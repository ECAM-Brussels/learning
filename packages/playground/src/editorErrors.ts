import * as monaco from 'monaco-editor'
import type { Issue } from './tree'

/** An error that the editor finds itself, TypeScript's or the `.step` language server's, which the page's reading doesn't know. */
export type EditorError = Pick<Issue, 'message' | 'position'>

/** Gives `report` the errors of an editor's own, whenever they change: not those it is given (`issues` of `Code`). */
export function watchErrors(
  editor: monaco.editor.IStandaloneCodeEditor,
  report: (errors: EditorError[]) => void,
) {
  const resource = editor.getModel()!.uri
  return monaco.editor.onDidChangeMarkers((changed) => {
    if (!changed.some((uri) => uri.toString() === resource.toString())) return
    report(
      monaco.editor
        .getModelMarkers({ resource })
        .filter(
          ({ owner, severity }) => owner !== 'code' && severity === monaco.MarkerSeverity.Error,
        )
        .map((marker) => ({
          message: marker.message,
          position: {
            line: marker.startLineNumber,
            column: marker.startColumn,
            endLine: marker.endLineNumber,
            endColumn: marker.endColumn,
          },
        })),
    )
  })
}
