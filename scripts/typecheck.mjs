/**
 * `tsc`, extended to type-check MDX files with the same engine as the MDX editor extension,
 * and `.step` files as VS Code's TypeScript server reads them (`@learning/step/volar`), a page's `step` blocks included.
 * Settings come from the `mdx` section of tsconfig.json.
 */
import { createMdxLanguagePlugin, resolvePlugins } from '@mdx-js/language-service'
import { runTsc } from '@volar/typescript/lib/quickstart/runTsc.js'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { findScriptLang } from '../packages/step/src/lang.ts'
import { addPageSteps, createStepLanguagePlugin } from '../packages/step/src/volar.ts'

const require = createRequire(import.meta.url)
const root = new URL('../tsconfig.json', import.meta.url)
const { config } = ts.readConfigFile(root.pathname, ts.sys.readFile)
const names = (config.mdx?.plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p))
const loaded = Object.fromEntries(
  await Promise.all(names.map(async (name) => [name, (await import(name)).default])),
)
const [remarkPlugins, virtualCodePlugins] = resolvePlugins(config.mdx, (name) => loaded[name])

runTsc(require.resolve('typescript/lib/tsc'), ['.mdx', '.step'], (_ts, options) => {
  // A page's `step` blocks, as the `.step` file they make, `page.mdx.step`.
  addPageSteps(options)
  return [
    createStepLanguagePlugin(findScriptLang),
    createMdxLanguagePlugin(
      remarkPlugins,
      virtualCodePlugins,
      config.mdx?.checkMdx ?? false,
      options.options.jsxImportSource ?? 'react',
    ),
  ]
})
