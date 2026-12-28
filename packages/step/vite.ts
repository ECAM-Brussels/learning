import { transformWithOxc, type Plugin } from 'vite'
import { loadStep } from './src/load'

/**
 * A `.step` file as JavaScript: the TypeScript it compiles to without its types, its JSX kept for Solid's compiler,
 * or written as calls (`jsx: 'calls'`) for a tool that reads no JSX in a file of another extension, as knip does.
 */
export async function compileStepToJs(
  id: string,
  source?: string,
  jsx: 'preserve' | 'calls' = 'preserve',
) {
  const { code, map } = loadStep(id.split('?')[0]!, source)
  const stripped = await transformWithOxc(
    code,
    `${id}.tsx`,
    { lang: 'tsx', jsx: jsx === 'preserve' ? 'preserve' : { runtime: 'classic' }, sourcemap: true },
    map,
  )
  return { code: stripped.code, map: stripped.map }
}

/**
 * Compiles `.step` files as they are imported, and a page's `step` blocks (`page.mdx?step`), to the JSX that Solid's plugin then compiles:
 * give it `.step` among its `extensions`, and put this plugin before it.
 * Vite strips TypeScript from `.ts` and `.tsx` modules only, and Solid's plugin keeps it: the types go here.
 */
export const step = (): Plugin => ({
  name: 'step',
  enforce: 'pre',
  transform: {
    filter: { id: [/\.step$/, /\.mdx\?step$/] },
    handler: (source, id) => compileStepToJs(id, source),
  },
})
