import { macros } from '@learning/mdx/macros'
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js'
import { TeX } from 'mathjax-full/js/input/tex.js'
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js'
import { mathjax } from 'mathjax-full/js/mathjax.js'
import { SVG } from 'mathjax-full/js/output/svg.js'

const adaptor = liteAdaptor()
RegisterHTMLHandler(adaptor)

/**
 * MathJax, rather than KaTeX as on the site: VS Code's hovers show images, not HTML,
 * and MathJax draws a formula as an SVG of its own, its glyphs as paths, needing no font.
 * The site's macros are MathJax's too, without their backslash.
 */
const document = mathjax.document('', {
  InputJax: new TeX({
    packages: AllPackages,
    macros: Object.fromEntries(Object.entries(macros).map(([name, body]) => [name.slice(1), body])),
  }),
  OutputJax: new SVG({ fontCache: 'none' }),
})

/** Pixels to an `ex`, which an image has no font to measure, for a formula a little larger than the hover's text. */
const EX = 9

/**
 * A formula as an SVG, in a colour, since an image doesn't inherit the editor's:
 * a mistake in its LaTeX shows in the formula, in red, as MathJax's `noerrors` writes it.
 */
export function renderFormula(latex: string, display: boolean, color: string) {
  const node = document.convert(latex, { display }) as Parameters<typeof adaptor.innerHTML>[0]
  return adaptor
    .innerHTML(node)
    .replaceAll('currentColor', color)
    .replace(/ style="[^"]*"/, '')
    .replaceAll(/(width|height)="([\d.]+)ex"/g, (_, side: string, size: string) => {
      return `${side}="${Math.ceil(Number(size) * EX)}"`
    })
}
