import katex from 'katex'
import { macros } from './macros.ts'

/**
 * A formula's HTML, as KaTeX renders it for the site:
 * in the browser for `Latex`, and when building a page for the formulas its source writes out (`Formula`).
 */
export function renderLatex(latex: string, displayMode = false) {
  return katex.renderToString(latex, { ...readOptions(displayMode), throwOnError: false })
}

const readOptions = (displayMode: boolean) => ({
  displayMode,
  strict: false,
  output: 'html' as const,
  // KaTeX adds the macros a formula defines to the object it is given.
  macros: { ...macros },
})

/**
 * Why the site can't show a formula, as KaTeX says it, or nothing:
 * for an editor whose drawing of it isn't KaTeX's (`packages/vscode`).
 */
export function findLatexError(latex: string, displayMode = false) {
  try {
    katex.renderToString(latex, { ...readOptions(displayMode), throwOnError: true })
    return undefined
  } catch (error) {
    if (error instanceof katex.ParseError) return error.message
    throw error
  }
}

/**
 * Whether `tex` puts a formula on a line of its own:
 * `tex.display` and `tex.inline` choose, and plain `tex` does when its template has several lines.
 */
export const isDisplayedTex = (latex: string, displayMode?: boolean) =>
  displayMode ?? latex.includes('\n')
