import { tw } from '@learning/components'
import { findFormula, type Formula } from '@learning/mdx/formulas'
import { renderLatex } from '@learning/mdx/katex'
import 'katex/dist/katex.min.css'
import * as monaco from 'monaco-editor'

const boxClass = tw`rounded-sm border border-gray-200 bg-white px-3 py-2 text-base text-gray-900 shadow-md`

/**
 * Shows the formula under the mouse above it, `$…$`, `$$…$$` or `` tex`…` ``, as KaTeX draws it on the page,
 * as VS Code's extension does (`packages/vscode`): Monaco's own hover, which opens below, shows Markdown, not KaTeX's HTML.
 */
export function showFormulas(editor: monaco.editor.IStandaloneCodeEditor) {
  const node = document.createElement('div')
  node.className = boxClass
  node.hidden = true
  let shown: Formula | undefined
  const widget: monaco.editor.IContentWidget = {
    allowEditorOverflow: true,
    getId: () => 'learning.formula',
    getDomNode: () => node,
    getPosition: () => {
      const model = editor.getModel()
      if (!shown || !model) return null
      return {
        position: model.getPositionAt(shown.start),
        preference: [
          monaco.editor.ContentWidgetPositionPreference.ABOVE,
          monaco.editor.ContentWidgetPositionPreference.BELOW,
        ],
      }
    },
  }
  editor.addContentWidget(widget)

  const show = (formula: Formula | undefined) => {
    if (formula?.start === shown?.start && formula?.latex === shown?.latex) return
    shown = formula
    node.hidden = !formula
    // KaTeX's HTML, which escapes the LaTeX it is given.
    node.innerHTML = formula ? renderLatex(formula.latex, formula.display) : ''
    editor.layoutContentWidget(widget)
  }
  editor.onMouseMove(({ target }) => {
    const model = editor.getModel()
    const position = target.type === monaco.editor.MouseTargetType.CONTENT_TEXT && target.position
    if (!model || !position) return show(undefined)
    const formula = findFormula(model.getValue(), model.getOffsetAt(position), true)
    show(formula?.latex ? formula : undefined)
  })
  editor.onMouseLeave(() => show(undefined))
  editor.onDidChangeModelContent(() => show(undefined))
}
