import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

// The extension as one CommonJS file, as VS Code loads it, with all it imports but VS Code's API.
const result = await Bun.build({
  entrypoints: ['./src/extension.ts'],
  outdir: './dist',
  target: 'node',
  format: 'cjs',
  external: ['vscode'],
  minify: true,
})
if (!result.success) {
  for (const log of result.logs) console.error(log)
  process.exit(1)
}

// KaTeX's style and fonts, which the hover's formulas embed (src/render.ts); woff2 only, as browsers read.
const katex = join(dirname(require.resolve('katex/package.json')), 'dist')
await Bun.write('./dist/katex/katex.min.css', Bun.file(join(katex, 'katex.min.css')))
for (const font of readdirSync(join(katex, 'fonts')).filter((name) => name.endsWith('.woff2')))
  await Bun.write(`./dist/katex/fonts/${font}`, Bun.file(join(katex, 'fonts', font)))

// The grammars, from those the site's highlighter injects into MDX.
const grammars = await import('@learning/components/src/Code/grammars')
const files = {
  'mdx-math': grammars.mdxMath,
  'mdx-directives': grammars.mdxDirectives,
  'tex-template': grammars.texTemplate,
}
for (const [file, { name, injectTo, ...grammar }] of Object.entries(files))
  await Bun.write(`./syntaxes/${file}.json`, JSON.stringify(grammar, null, 2))
