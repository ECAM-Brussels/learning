// The extension as one CommonJS file, as VS Code loads it, with all it imports but VS Code's API,
// the language server of `.step` files that it starts (`packages/step/server.ts`),
// and the tests that VS Code runs (`e2e/run.ts`), which the package leaves out.
const result = await Bun.build({
  entrypoints: ['./src/extension.ts', '../step/server.ts', './e2e/suite.ts'],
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

// The grammars, from those the site's highlighter injects into MDX.
const grammars = await import('@learning/components/src/Code/grammars')
const files = {
  'mdx-math': grammars.mdxMath,
  'mdx-directives': grammars.mdxDirectives,
  'mdx-step': grammars.mdxStep,
  'tex-template': grammars.texTemplate,
  step: grammars.stepLanguage,
  'step-formula': grammars.stepFormula,
}
for (const [file, { name, injectTo, ...grammar }] of Object.entries(files))
  await Bun.write(`./syntaxes/${file}.json`, JSON.stringify(grammar, null, 2))
// How a `.step` file is edited, which the playground's Monaco takes too.
const { stepLanguageConfiguration } = await import('@learning/step/language')
await Bun.write('./syntaxes/step-language.json', JSON.stringify(stepLanguageConfiguration, null, 2))
