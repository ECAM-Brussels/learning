import katex from 'katex'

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
    macros: {
      '\\placeholder': '',
      '\\exponentialE': 'e',
      '\\imaginaryI': 'i',
    },
  })
}
