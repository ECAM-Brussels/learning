import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createOnigurumaEngine } from 'shiki/engine/oniguruma'
import { bundledLanguages } from 'shiki/langs'
import { bundledThemes } from 'shiki/themes'
import { mdxDirectives, mdxMath, mdxStep, stepFormula, stepLanguage, texTemplate } from './grammars'

/** The colours of every piece of code, highlighted or in an editor. */
export const CODE_THEME = 'github-light'

let highlighter: Promise<HighlighterCore> | undefined

/**
 * The page's one highlighter, which Monaco shares.
 * Its regular expressions are Oniguruma's, compiled to WebAssembly, as VS Code's are:
 * JavaScript's engine misreads some grammars, TSX's among them, without an error.
 */
export function loadHighlighter() {
  highlighter ??= createHighlighterCore({
    themes: [bundledThemes[CODE_THEME]()],
    engine: createOnigurumaEngine(import('shiki/wasm')),
  })
  return highlighter
}

/**
 * Loads a language's grammar and returns the name it has in the highlighter, `text` for one Shiki doesn't know.
 * TypeScript is read with TSX's grammar, which Monaco then also uses: Monaco has one language for both.
 * JavaScript's grammar already reads JSX.
 * MDX's needs those of the code and the formulas it holds: without them, they show as plain text.
 * It is read with its formulas, directives, `` tex`…` `` templates and `step` blocks (`grammars.ts`).
 * A `.step` file's (`step`) needs TSX's, LaTeX's and Python's too.
 */
export async function loadLanguage(lang: string) {
  const name = ['ts', 'typescript', 'tsx'].includes(lang)
    ? 'typescript'
    : ['js', 'javascript', 'jsx'].includes(lang)
      ? 'javascript'
      : lang
  const shiki = await loadHighlighter()
  if (shiki.getLoadedLanguages().includes(name)) return name
  if (name === 'mdx') {
    await Promise.all([loadLanguage('typescript'), loadLanguage('latex'), loadLanguage('step')])
    await shiki.loadLanguage(bundledLanguages.mdx, mdxMath, mdxDirectives, texTemplate, mdxStep)
  } else if (name === 'step') {
    await Promise.all([loadLanguage('typescript'), loadLanguage('latex'), loadLanguage('python')])
    await shiki.loadLanguage(stepLanguage, stepFormula)
  } else if (name === 'typescript') {
    const { default: tsx } = await bundledLanguages.tsx()
    // `tsx` too: the language of the sources an editor opens without Monaco's TypeScript checking them,
    // which reads only `typescript` models, such as those the step playground's definitions lead to.
    await shiki.loadLanguage(
      tsx.map((grammar) => ({ ...grammar, name: 'typescript', aliases: ['tsx'] })),
    )
  } else if (name in bundledLanguages) {
    await shiki.loadLanguage(bundledLanguages[name as keyof typeof bundledLanguages])
  } else {
    return 'text'
  }
  return name
}

let texTemplateLoaded: Promise<void> | undefined
const loadTexTemplate = () =>
  (texTemplateLoaded ??= (async () => {
    const shiki = await loadHighlighter()
    await loadLanguage('latex')
    await shiki.loadLanguage(texTemplate)
  })())

/** A piece of a line in one colour, and Shiki's font style: 1 italic, 2 bold, 4 underlined, 8 struck through. */
export type Token = { content: string; color?: string | undefined; fontStyle?: number | undefined }

// The server highlights the same code on every request for a page.
const highlighted = new Map<string, Promise<Token[][]>>()

/** The lines of some code, cut into coloured tokens: only what the view reads, which the server serializes. */
export async function tokenize(code: string, lang: string) {
  const name = await loadLanguage(lang)
  // LaTeX's grammar only for code that has a template of it: most code shown has none.
  if (code.includes('tex`') && (name === 'typescript' || name === 'javascript'))
    await loadTexTemplate()
  const shiki = await loadHighlighter()
  return shiki
    .codeToTokens(code, { lang: name, theme: CODE_THEME })
    .tokens.map((line) =>
      line.map(({ content, color, fontStyle }): Token => ({ content, color, fontStyle })),
    )
}

/** `tokenize`, once for each piece of code: not for code as it is typed, which would keep every version of it. */
export function highlightCode(code: string, lang: string) {
  const key = `${lang}\n${code}`
  let tokens = highlighted.get(key)
  if (!tokens) {
    tokens = tokenize(code, lang)
    highlighted.set(key, tokens)
  }
  return tokens
}
