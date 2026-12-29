import { transformAsync } from '@solidjs/compiler'
import { plugin } from 'bun'
import { dirname, resolve } from 'node:path'
import { loadStep } from './src/load'

async function compile(path: string) {
  const { code } = loadStep(path)
  const solid = await transformAsync(code, {
    filename: `${path}.tsx`,
    generate: 'dom',
    dev: true,
    moduleName: '@solidjs/web',
  })
  return { contents: solid.code, loader: 'ts' as const }
}

/**
 * Compiles `.step` files as the tests import them, and a page's `step` blocks (`page.mdx?step`),
 * then their JSX with Solid's compiler, as the site's build does (`vite.ts`). A test preload registers it.
 */
plugin({
  name: 'step',
  setup(build) {
    build.onLoad({ filter: /\.step$/ }, ({ path }) => compile(path))
    build.onResolve({ filter: /\.mdx\?step$/ }, ({ path, importer }) => ({
      path: resolve(dirname(importer), path.slice(0, -'?step'.length)),
      namespace: 'page-steps',
    }))
    // Outside the file system's namespace, Bun resolves the blocks' relative imports against nothing, and calls no plugin for them:
    // they import from the page's folder.
    build.onLoad({ filter: /\.mdx$/, namespace: 'page-steps' }, async ({ path }) => {
      const compiled = await compile(path)
      const contents = compiled.contents.replaceAll(
        /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.\.?\/[^"']*)\2/g,
        (_, keyword: string, quote: string, relative: string) =>
          `${keyword}${quote}${resolve(dirname(path), relative)}${quote}`,
      )
      return { ...compiled, contents }
    })
  },
})
