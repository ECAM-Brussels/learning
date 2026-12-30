import { StateEffect, StateField, type Extension } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, type DecorationSet } from '@codemirror/view'
import { tokenize, type Token } from './highlighter'

/** Milliseconds without a keystroke after which the code is coloured again: until then, its colours move with it. */
const COLOUR_DELAY = 80

const setColours = StateEffect.define<DecorationSet>()
const colours = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(shown, transaction) {
    for (const effect of transaction.effects) if (effect.is(setColours)) return effect.value
    return shown.map(transaction.changes)
  },
  provide: (field) => EditorView.decorations.from(field),
})

const styles = (token: Token) =>
  [
    token.color && `color:${token.color}`,
    (token.fontStyle ?? 0) & 1 && 'font-style:italic',
    (token.fontStyle ?? 0) & 2 && 'font-weight:bold',
  ]
    .filter(Boolean)
    .join(';')

/**
 * Colours the code with Shiki, as the highlighted code and Monaco are, for a language CodeMirror has no grammar of,
 * such as `.step` files or MDX with the site's formulas and directives.
 * CodeMirror reads its own grammars as the code changes; Shiki reads it whole again, once the typing pauses.
 */
export const shikiColours = (lang: string): Extension => [
  colours,
  ViewPlugin.fromClass(
    class {
      timer: ReturnType<typeof setTimeout> | undefined
      closed = false
      constructor(readonly view: EditorView) {
        void this.colour()
      }
      update(update: { docChanged: boolean }) {
        if (!update.docChanged) return
        clearTimeout(this.timer)
        this.timer = setTimeout(() => void this.colour(), COLOUR_DELAY)
      }
      destroy() {
        this.closed = true
        clearTimeout(this.timer)
      }
      async colour() {
        const { doc } = this.view.state
        const lines = await tokenize(doc.toString(), lang)
        // Changed meanwhile: the colours of the new text are on their way.
        if (this.closed || this.view.state.doc !== doc) return
        const marks = lines.flatMap((tokens, index) => {
          let from = doc.line(index + 1).from
          return tokens.flatMap((token) => {
            const start = from
            from += token.content.length
            const style = styles(token)
            return style && token.content
              ? [Decoration.mark({ attributes: { style }, inclusive: true }).range(start, from)]
              : []
          })
        })
        this.view.dispatch({ effects: setColours.of(Decoration.set(marks)) })
      }
    },
  ),
]
