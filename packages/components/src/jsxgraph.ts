import { renderLatexIn } from '@learning/mdx/katex'
import JXG, { JSXGraph } from 'jsxgraph'
import 'katex/dist/katex.min.css'

// The labels' formulas are drawn as those of the page, in the course's notation.
Reflect.set(globalThis, 'katex', { render: renderLatexIn })
JXG.Options.text.useKatex = true

// JSXGraph places every label with autoPosition at each update, even empty labels of hidden points,
// such as the dozens a 3D view creates: each tries 12 places against every element of the board.
type TextInternals = JXG.Text & {
  plaintext: string
  element?: { visPropCalc: { visible: boolean } }
  visPropCalc: { visible: boolean }
  updateRenderer: () => JXG.Text
  updateRendererGeneric: (method: string) => JXG.Text
}
const textPrototype = (JXG as unknown as { Text: { prototype: TextInternals } }).Text.prototype

const updateTextRenderer = textPrototype.updateRenderer
textPrototype.updateRenderer = function (this: TextInternals) {
  const shown =
    this.visPropCalc.visible && this.element?.visPropCalc.visible !== false && this.plaintext !== ''
  return shown ? updateTextRenderer.call(this) : this.updateRendererGeneric('updateText')
}

export { JSXGraph, JXG }
