import type { Plugin } from 'vite'
import satteri from 'vite-plugin-satteri'
import config from './config'

/**
 * Compiles `.md` and `.mdx` files with this repository's syntax,
 * except those imported with `?raw`, which Vite gives as source:
 * the server reads who may draw on a deck from the page's source (`registerPageSources` in `@learning/core`),
 * and satteri's plugin compiles every `.mdx` id, whatever its query.
 */
export function mdx(): Plugin {
  const plugin = satteri(config)
  const transform = plugin.transform as Extract<Plugin['transform'], (...args: never[]) => unknown>
  return {
    ...plugin,
    async transform(code, id, options) {
      if (/[?&]raw(?:&|$)/.test(id)) return null
      const result = (await transform.call(this, code, id, options)) as
        { code: string; map: null } | null | undefined
      // solid-refresh re-renders a component whose source changed, and registers only those with a capitalised name.
      // A page with a layout (`export default defineMeta(…)`) uses its text only as `<_createMdxContent />`,
      // which it neither registers nor counts as a dependency: editing the text would show nothing until a reload.
      // satteri gives no source map, so renaming moves no position.
      if (!result) return result
      return { ...result, code: result.code.replaceAll(/\b_createMdxContent\b/g, 'MDXBody') }
    },
  }
}
