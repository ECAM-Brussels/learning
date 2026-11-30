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
    transform(code, id, options) {
      if (/[?&]raw(?:&|$)/.test(id)) return null
      return transform.call(this, code, id, options)
    },
  }
}
