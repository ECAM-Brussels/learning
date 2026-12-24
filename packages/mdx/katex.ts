import katex from 'katex'
import { macros } from './macros.ts'

/**
 * A formula's HTML, as KaTeX renders it for the site:
 * in the browser for `Latex`, and when building a page for the formulas its source writes out (`Formula`).
 */
export function renderLatex(latex: string, displayMode = false) {
  return katex.renderToString(latex, {
    displayMode,
    strict: false,
    throwOnError: false,
    output: 'html',
    // KaTeX adds the macros a formula defines to the object it is given.
    macros: { ...macros },
  })
}

/**
 * Whether `tex` puts a formula on a line of its own:
 * `tex.display` and `tex.inline` choose, and plain `tex` does when its template has several lines.
 */
export const isDisplayedTex = (latex: string, displayMode?: boolean) =>
  displayMode ?? latex.includes('\n')
