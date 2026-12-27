import { transformAsync } from '@solidjs/compiler'
import { plugin } from 'bun'
import { loadStep } from './src/load'

/**
 * Compiles `.step` files as the tests import them, then their JSX with Solid's compiler, as the site's build does
 * (`vite.ts`). A test preload registers it.
 */
plugin({
  name: 'step',
  setup(build) {
    build.onLoad({ filter: /\.step$/ }, async ({ path }) => {
      const { code } = loadStep(path)
      const solid = await transformAsync(code, {
        filename: `${path}.tsx`,
        generate: 'dom',
        dev: true,
        moduleName: '@solidjs/web',
      })
      return { contents: solid.code, loader: 'ts' }
    })
  },
})
