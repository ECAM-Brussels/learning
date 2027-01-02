import katex from 'katex'
import { macros } from './macros.ts'

type Token = { text: string }
/** What KaTeX gives a macro that is a function: the rest of the formula, its next token last. */
type MacroContext = {
  consumeArgs: (count: number) => Token[][]
  pushTokens: (tokens: Token[]) => void
  future: () => Token
}

const greekLetter =
  /^\\(?:var)?(?:alpha|beta|gamma|delta|epsilon|zeta|eta|theta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|chi|psi|omega)$/i

/**
 * A vector, `\vec{x}`, drawn with its arrow and in bold, one of which the page shows:
 * the formulas of a page are drawn as it is built, before its course's `MathNotation` is known,
 * whose `vectors` chooses by CSS (`style.css` of the site).
 */
const drawVector = (context: MacroContext) => {
  const [name = []] = context.consumeArgs(1)
  const hasScript = ['^', '_', "'"].includes(context.future().text)
  context.pushTokens([{ text: '}' }, ...name, { text: '{' }])
  // KaTeX has no upright bold for Greek letters, and would leave them as they are.
  const bold = name.some(({ text }) => greekLetter.test(text)) ? '\\boldsymbol' : '\\mathbf'
  // The last form sets where an exponent or an index goes, as high as beside a letter: without the letter's depth, as KaTeX does,
  // and not in a group, whose height would be the arrow's.
  const forms = `\\htmlClass{vec-arrow}{\\vec{#1}}\\htmlClass{vec-bold}{\\smash[b]{${bold}{#1}}}`
  return hasScript ? forms : `{${forms}}`
}

/** `\vec` under another name, since a macro that used its own would never end. */
const nameVectors = (latex: string) => latex.replace(/\\vec(?![A-Za-z])/g, '\\drawnVector')

/**
 * A formula's HTML, as KaTeX renders it for the site:
 * in the browser for `Latex`, and when building a page for the formulas its source writes out (`Formula`).
 */
export function renderLatex(latex: string, displayMode = false) {
  return katex.renderToString(nameVectors(latex), {
    ...readOptions(displayMode),
    throwOnError: false,
  })
}

/** Renders a formula in an element, for a library that calls KaTeX itself, as JSXGraph does for its labels. */
export function renderLatexIn(latex: string, element: HTMLElement) {
  element.innerHTML = renderLatex(latex)
}

const readOptions = (displayMode: boolean) => ({
  displayMode,
  strict: false,
  output: 'html' as const,
  // KaTeX adds the macros a formula defines to the object it is given.
  macros: {
    ...macros,
    '\\drawnVector': drawVector as unknown as string,
  },
  // The only HTML a formula may write: the classes of a vector's two forms.
  trust: (context: { command: string; class?: string }) =>
    context.command === '\\htmlClass' && /^vec-(?:arrow|bold)$/.test(context.class ?? ''),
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
