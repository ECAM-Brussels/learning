import type { Plugin } from 'vite'
import satteri from 'vite-plugin-satteri'
import config from './config'
import { readFrontmatter } from './frontmatter.js'

/**
 * Gives a page's frontmatter to `defineMeta`, as the layout that MDX wraps the page in,
 * on as many lines as it took, so that errors in the page keep their lines.
 */
function frontmatterLayout(code: string, id: string): string {
  const frontmatter = readFrontmatter(code)
  if (!frontmatter) return code
  const [issue] = frontmatter.issues
  if (issue) throw new Error(`${id}: invalid frontmatter, ${issue.message}`)
  // A page that also exports a layout fails to compile: MDX takes a single one.
  const layout =
    "import { defineMeta as _defineMeta } from '@learning/components'\n" +
    `export default _defineMeta(${JSON.stringify(frontmatter.meta)})`
  const lines = code.slice(0, frontmatter.end).split('\n').length - 1
  return layout + '\n'.repeat(Math.max(lines - 1, 2)) + code.slice(frontmatter.end)
}

/**
 * Compiles `.md` and `.mdx` files with this repository's syntax, an MDX page's frontmatter as its `defineMeta`,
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
      if (/\.mdx(?:\?|$)/.test(id)) code = frontmatterLayout(code, id)
      const result = (await transform.call(this, code, id, options)) as
        { code: string; map: null } | null | undefined
      // solid-refresh re-renders a component whose source changed, and registers only those with a capitalised name.
      // A page with a layout, such as its frontmatter, uses its text only as `<_createMdxContent />`,
      // which it neither registers nor counts as a dependency: editing the text would show nothing until a reload.
      // satteri gives no source map, so renaming moves no position.
      if (!result) return result
      return { ...result, code: result.code.replaceAll(/\b_createMdxContent\b/g, 'MDXBody') }
    },
  }
}
