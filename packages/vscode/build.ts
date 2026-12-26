// The extension as one CommonJS file, as VS Code loads it, with all it imports but VS Code's API.
// And the tests that VS Code runs (`e2e/run.ts`), which the package leaves out.
const result = await Bun.build({
  entrypoints: ['./src/extension.ts', './e2e/suite.ts'],
  naming: { entry: '[name].js' },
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

// The plugin of VS Code's TypeScript server for `.step` files (`packages/step/typescript-plugin.ts`),
// as a package of the extension's own, where the server looks for it (`typescriptServerPlugins`).
const plugin = 'node_modules/learning-step-typescript-plugin'
const built = await Bun.build({
  entrypoints: ['../step/typescript-plugin.ts'],
  naming: { entry: 'index.js' },
  outdir: plugin,
  target: 'node',
  format: 'cjs',
  minify: true,
})
if (!built.success) {
  for (const log of built.logs) console.error(log)
  process.exit(1)
}
await Bun.write(
  `${plugin}/package.json`,
  JSON.stringify({ name: 'learning-step-typescript-plugin', main: 'index.js' }, null, 2),
)

// The grammars, from those the site's highlighter injects into MDX.
const grammars = await import('@learning/components/src/Code/grammars')
const files = {
  'mdx-math': grammars.mdxMath,
  'mdx-directives': grammars.mdxDirectives,
  'tex-template': grammars.texTemplate,
  step: grammars.stepLanguage,
}
for (const [file, { name, injectTo, ...grammar }] of Object.entries(files))
  await Bun.write(`./syntaxes/${file}.json`, JSON.stringify(grammar, null, 2))
