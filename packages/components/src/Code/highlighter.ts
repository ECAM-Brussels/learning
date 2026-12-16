import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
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
 * Loads a language's grammar and returns the name it has in the highlighter, `text` for one Shiki doesn't know.
 * TypeScript is read with TSX's grammar, which Monaco then also uses: Monaco has one language for both.
 * JavaScript's grammar already reads JSX.
 */
export async function loadLanguage(lang: string) {
  const name = ['ts', 'typescript', 'tsx'].includes(lang)
    ? 'typescript'
    : ['js', 'javascript', 'jsx'].includes(lang)
      ? 'javascript'
      : lang
  const shiki = await loadHighlighter()
  if (shiki.getLoadedLanguages().includes(name)) return name
  if (name === 'typescript') {
    const { default: tsx } = await bundledLanguages.tsx()
    await shiki.loadLanguage(tsx.map((grammar) => ({ ...grammar, name: 'typescript' })))
  } else if (name in bundledLanguages) {
    await shiki.loadLanguage(bundledLanguages[name as keyof typeof bundledLanguages])
  } else {
    return 'text'
  }
  return name
}
