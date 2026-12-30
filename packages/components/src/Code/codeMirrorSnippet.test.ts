import { snippet } from '@codemirror/autocomplete'
import { EditorState } from '@codemirror/state'
import { expect, test } from 'bun:test'
import { toCodeMirrorSnippet } from './codeMirrorSnippet'

/** What CodeMirror writes for a snippet of Monaco's. */
function write(template: string) {
  let state = EditorState.create()
  snippet(toCodeMirrorSnippet(template))(
    { state, dispatch: (transaction) => (state = transaction.state) },
    null,
    0,
    0,
  )
  return state.doc.toString()
}

test.each([
  [
    '<Factor id="${1:factoriser}" expr="${2:x^2 - 5x + 6}" />',
    '<Factor id="factoriser" expr="x^2 - 5x + 6" />',
  ],
  ['expr="$1"', 'expr=""'],
  [':::definition[${1:Titre}]\n$0\n:::', ':::definition[Titre]\n\n:::'],
  ['\\$\\$\n${1:x = 1}\n\\$\\$', '$$\nx = 1\n$$'],
  ['label="${3:\\\\vec u}"', 'label="\\vec u"'],
  ['\\\\{1, 2\\\\}', '\\{1, 2\\}'],
])('%s is written as Monaco writes it', (template, written) => {
  expect(write(template)).toBe(written)
})
