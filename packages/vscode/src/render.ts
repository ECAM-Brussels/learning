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
 * MathJax draws the hover's formulas, as an SVG of its own whose glyphs are paths, needing no font:
 * an image of KaTeX's HTML, as the site shows it, would carry its fonts, and its size would be a guess,
 * since KaTeX leaves widths to the browser. Both lay formulas out with TeX's rules and its fonts' shapes.
 * KaTeX still says whether the site can show a formula (`findLatexError`): the two don't accept the same LaTeX.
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

/** A formula as an SVG, in a colour, since an image doesn't inherit the editor's. */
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
