import { toVideoModule } from '@learning/video'
import { transformAsync } from '@solidjs/compiler'
import { Glob, plugin } from 'bun'
import { join } from 'node:path'
import '../../packages/core/test.setup'
import { pageFolders } from './pageFolders.js'

let compiled: Promise<Record<string, string>> | undefined

/** Every page's MDX, compiled at once in a process of its own (see `mdx.compile.ts`). */
async function compileMdx() {
  const files = pageFolders.flatMap((folder) =>
    [...new Glob('**/*.mdx').scanSync(folder)]
      .filter((file) => !file.startsWith('node_modules/'))
      .map((file) => join(folder, file)),
  )
  const process = Bun.spawn(['bun', join(import.meta.dir, 'mdx.compile.ts'), ...files], {
    stderr: 'inherit',
  })
  const output = await new Response(process.stdout).text()
  if ((await process.exited) !== 0) throw new Error('Compiling the MDX pages failed')
  return JSON.parse(output) as Record<string, string>
}

/**
 * Pages for `pages.test.tsx`: MDX compiled as Vite does, then as Solid JSX;
 * images by their path, and videos by their addresses.
 */
plugin({
  name: 'pages',
  setup(build) {
    build.onLoad({ filter: /\.mdx$/ }, async ({ path }) => {
      const code = (await (compiled ??= compileMdx()))[path]
      if (code === undefined) throw new Error(`${path} is not a page's MDX`)
      const solid = await transformAsync(code, {
        filename: `${path}.jsx`,
        generate: 'dom',
        dev: true,
        moduleName: '@solidjs/web',
      })
      return { contents: solid.code, loader: 'js' }
    })
    build.onLoad({ filter: /\.(png|jpe?g|gif|svg|webp)$/ }, ({ path }) => ({
      contents: `export default ${JSON.stringify(path)}`,
      loader: 'js',
    }))
    build.onLoad({ filter: /\.video$/ }, async ({ path }) => ({
      contents: toVideoModule(await Bun.file(path).text()),
      loader: 'js',
    }))
  },
})
