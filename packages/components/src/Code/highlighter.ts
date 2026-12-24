import { createHighlighterCore, type HighlighterCore, type LanguageRegistration } from 'shiki/core'
import { createOnigurumaEngine } from 'shiki/engine/oniguruma'
import { bundledLanguages } from 'shiki/langs'
import { bundledThemes } from 'shiki/themes'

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
 * Formulas in MDX, `$…$` and `$$…$$`, read as LaTeX:
 * MDX's grammar doesn't know them, and would read their braces as code.
 */
const mdxMath: LanguageRegistration = {
  name: 'mdx-math',
  scopeName: 'text.mdx.math',
  injectTo: ['source.mdx'],
  // Not inside a formula, where it would take the closing `$$` for an opening one.
  injectionSelector:
    'L:source.mdx -markup.math -markup.raw -markup.code -meta.embedded -string -comment',
  repository: {},
  patterns: (
    [
      ['\\$\\$', '\\$\\$', 'block'],
      ['(?<![\\\\$])\\$(?!\\$)', '\\$', 'inline'],
    ] as const
  ).map(([begin, end, kind]) => ({
    begin,
    end,
    name: `markup.math.${kind}.mdx`,
    beginCaptures: { 0: { name: 'constant.character.math.tex' } },
    endCaptures: { 0: { name: 'constant.character.math.tex' } },
    patterns: [{ include: 'text.tex.latex' }],
  })),
}

/**
 * Loads a language's grammar and returns the name it has in the highlighter, `text` for one Shiki doesn't know.
 * TypeScript is read with TSX's grammar, which Monaco then also uses: Monaco has one language for both.
 * JavaScript's grammar already reads JSX.
 * MDX's needs those of the code and the formulas it holds: without them, they show as plain text.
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
    await Promise.all([loadLanguage('typescript'), loadLanguage('latex')])
    await shiki.loadLanguage(bundledLanguages.mdx, mdxMath)
  } else if (name === 'typescript') {
    const { default: tsx } = await bundledLanguages.tsx()
    await shiki.loadLanguage(tsx.map((grammar) => ({ ...grammar, name: 'typescript' })))
  } else if (name in bundledLanguages) {
    await shiki.loadLanguage(bundledLanguages[name as keyof typeof bundledLanguages])
  } else {
    return 'text'
  }
  return name
}

/** A piece of a line in one colour, and Shiki's font style: 1 italic, 2 bold, 4 underlined, 8 struck through. */
export type Token = { content: string; color?: string | undefined; fontStyle?: number | undefined }

// The server highlights the same code on every request for a page.
const highlighted = new Map<string, Promise<Token[][]>>()

/** The lines of some code, cut into coloured tokens: only what the view reads, which the server serializes. */
export function highlightCode(code: string, lang: string) {
  const key = `${lang}\n${code}`
  let tokens = highlighted.get(key)
  if (!tokens) {
    tokens = (async () => {
      const name = await loadLanguage(lang)
      const shiki = await loadHighlighter()
      return shiki
        .codeToTokens(code, { lang: name, theme: CODE_THEME })
        .tokens.map((line) =>
          line.map(({ content, color, fontStyle }): Token => ({ content, color, fontStyle })),
        )
    })()
    highlighted.set(key, tokens)
  }
  return tokens
}
