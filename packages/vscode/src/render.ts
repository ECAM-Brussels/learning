import { renderLatex } from '@learning/mdx/katex'
import { macros } from '@learning/mdx/macros'
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js'
import { TeX } from 'mathjax-full/js/input/tex.js'
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js'
import { mathjax } from 'mathjax-full/js/mathjax.js'
import { SVG } from 'mathjax-full/js/output/svg.js'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const adaptor = liteAdaptor()
RegisterHTMLHandler(adaptor)

/**
 * MathJax, only to measure: KaTeX leaves widths to the browser, and an image has to state its own.
 * Both lay formulas out with TeX's rules and font metrics, so MathJax's width is KaTeX's, within a few percent.
 */
const measurer = mathjax.document('', {
  InputJax: new TeX({
    packages: AllPackages,
    macros: Object.fromEntries(Object.entries(macros).map(([name, body]) => [name.slice(1), body])),
  }),
  OutputJax: new SVG({ fontCache: 'none' }),
})

/** The size of a hover's formula: KaTeX's `em`, which is 1.21 times its text's, as on the site. */
const EM = 16 * 1.21
/** Room for MathJax's size to fall short of KaTeX's, in `em`, on each side. */
const MARGIN = 0.3

/** A formula's width and height in `em`, from MathJax's drawing, whose units are thousandths of one. */
function measure(latex: string, display: boolean) {
  const node = measurer.convert(latex, { display }) as Parameters<typeof adaptor.innerHTML>[0]
  const viewBox = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(adaptor.outerHTML(node))
  return { width: Number(viewBox?.[1] ?? 0) / 1000, height: Number(viewBox?.[2] ?? 0) / 1000 }
}

/** A face of KaTeX's fonts, by its family, weight and style, as `KaTeX_Main 700 italic`. */
const findFace = (rule: string) => {
  const family = /font-family:"?(KaTeX_\w+)/.exec(rule)?.[1]
  const weight = /font-weight:(\w+)/.exec(rule)?.[1]
  const style = /font-style:(\w+)/.exec(rule)?.[1]
  return `${family} ${weight === 'bold' || weight === '700' ? '700' : '400'} ${style ?? 'normal'}`
}

/** KaTeX's style and fonts, from its folder: in the extension, copied beside it (`build.ts`). */
type Katex = { css: string; faces: Map<string, string> }

/** KaTeX's stylesheet without its fonts, and each face's `@font-face`, its file embedded. */
export function loadKatex(folder: string): Katex {
  const stylesheet = readFileSync(join(folder, 'katex.min.css'), 'utf8')
  const faces = new Map<string, string>()
  const css = stylesheet.replaceAll(/@font-face\{([^}]*)\}/g, (_, rule: string) => {
    const file = /url\(fonts\/([\w-]+\.woff2)\)/.exec(rule)?.[1]
    if (file) {
      const data = readFileSync(join(folder, 'fonts', file)).toString('base64')
      const face = rule.replace(
        /src:[^;}]*/,
        `src:url(data:font/woff2;base64,${data}) format("woff2")`,
      )
      faces.set(findFace(rule), `@font-face{${face}}`)
    }
    return ''
  })
  return { css, faces }
}

/**
 * The faces a formula's HTML uses, from the classes to which KaTeX's stylesheet gives a font:
 * an image can't load fonts, so it holds those it needs, at about 30 kB each, rather than all 300 kB of them.
 */
function findFaces(css: string, html: string) {
  const faces = new Set(['KaTeX_Main 400 normal'])
  const elements = [...html.matchAll(/class="([^"]*)"/g)].map(([, names]) => names!.split(' '))
  for (const [, selector, rule] of css.matchAll(/([^{}]+)\{([^}]*font-family:"?KaTeX_[^}]*)\}/g)) {
    // An element that has every class of a selector's last part, `.delimsizing.size3`, of one of them.
    const used = selector!.split(',').some((one) => {
      const names =
        one
          .trim()
          .split(/\s+/)
          .at(-1)
          ?.match(/(?<=\.)[\w-]+/g) ?? []
      return elements.some((element) => names.every((name) => element.includes(name)))
    })
    if (used) faces.add(findFace(rule!))
  }
  return faces
}

/**
 * A formula as an image, an SVG that holds KaTeX's HTML, as the site renders it, with its style and fonts,
 * in a colour, since an image doesn't inherit the editor's: a mistake in its LaTeX shows in red, as on the site.
 */
export function renderFormula(katex: Katex, latex: string, display: boolean, color: string) {
  const html = renderLatex(latex, display)
  const size = measure(latex, display)
  const width = size.width + 2 * MARGIN
  // MathJax draws some delimiters shorter than KaTeX does, as a brace of cases.
  const height = size.height + 2 * MARGIN + 0.25
  const fonts = [...findFaces(katex.css, html)].map((face) => katex.faces.get(face) ?? '')
  const stylesheet = `${fonts.join('')}${katex.css}
.katex-display{margin:0}.katex{font-size:${EM}px}
body{margin:0;padding:${MARGIN}em;color:${color};font-size:${EM}px;white-space:nowrap}`
  const [w, h] = [Math.ceil(width * EM), Math.ceil(height * EM)]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\
<foreignObject width="100%" height="100%"><body xmlns="http://www.w3.org/1999/xhtml">\
<style>${escapeXml(stylesheet)}</style>${toXhtml(html)}</body></foreignObject></svg>`
}

const escapeXml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')

/** KaTeX's HTML as XHTML, which an SVG holds: its void elements closed. */
const toXhtml = (html: string) =>
  html.replaceAll(/<(br|img|hr|input)([^>]*?)\/?>/g, '<$1$2/>').replaceAll('&nbsp;', '&#160;')
