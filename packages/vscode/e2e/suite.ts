// What a teacher sees in VS Code on a page of a course (`page.ts`), the extension running there (`run.ts`).
import assert from 'node:assert/strict'
import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as vscode from 'vscode'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function until<T>(read: () => T | Promise<T>, done: (value: T) => boolean, seconds = 10) {
  let value = await read()
  for (let tries = 0; tries < seconds * 5 && !done(value); tries++) {
    await wait(200)
    value = await read()
  }
  return value
}

/** A page of the workspace, open, and where a piece of its text starts. */
async function open(path: string) {
  const [folder] = vscode.workspace.workspaceFolders ?? []
  const document = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(folder!.uri, path))
  await vscode.window.showTextDocument(document)
  return { document, find: (text: string) => document.positionAt(document.getText().indexOf(text)) }
}

/** What completes at the end of some text, in a page of its own. */
async function complete(text: string) {
  const document = await vscode.workspace.openTextDocument({ language: 'mdx', content: text })
  const list = await vscode.commands.executeCommand<vscode.CompletionList>(
    'vscode.executeCompletionItemProvider',
    document.uri,
    document.positionAt(text.length),
  )
  return list.items
}

/** A hover's text: VS Code's commands give markdown strings. */
const readContent = (part: unknown) => (part instanceof vscode.MarkdownString ? part.value : '')

const label = (item: vscode.CompletionItem) =>
  typeof item.label === 'string' ? item.label : item.label.label

const findPreviewTab = () =>
  vscode.window.tabGroups.all
    .flatMap((group) => group.tabs)
    .find((each) => each.label.startsWith('Aperçu'))

/** The repository, around the extension that runs from its `dist`: `.step` files are checked there only. */
const repository = join(__dirname, '../../..')

/** A file of the repository, open, whatever folder VS Code opened. */
async function openInRepository(path: string) {
  const document = await vscode.workspace.openTextDocument(vscode.Uri.file(join(repository, path)))
  await vscode.window.showTextDocument(document)
  return document
}

const tests: Record<string, () => Promise<void>> = {
  async 'colours formulas as LaTeX and directives as tags'() {
    const { document } = await open('content/demo/index.mdx')
    const tokens = await vscode.commands.executeCommand<{ c: string; t: string }[]>(
      '_workbench.captureSyntaxTokens',
      document.uri,
    )
    const frac = tokens.find((token) => token.c.includes('frac'))
    assert.match(frac?.t ?? '', /markup\.math\.inline\.mdx.*support\.function/)
    const directive = tokens.find((token) => token.c === 'definition')
    assert.match(directive?.t ?? '', /entity\.name\.tag\.directive\.mdx/)
  },

  async 'draws the formula under the mouse'() {
    const { document, find } = await open('content/demo/index.mdx')
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      'vscode.executeHoverProvider',
      document.uri,
      find('frac'),
    )
    const shown = hovers.flatMap((hover) => hover.contents.map(readContent))
    assert.ok(
      shown.some((text) => text.includes('data:image/svg+xml')),
      shown.join('\n'),
    )
  },

  async "names a skill's French name on hover"() {
    const document = await vscode.workspace.openTextDocument({
      language: 'mdx',
      content: '<Factor skill="algebra/expanding" />',
    })
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      'vscode.executeHoverProvider',
      document.uri,
      new vscode.Position(0, 20),
    )
    const shown = hovers.flatMap((hover) => hover.contents.map(readContent)).join('\n')
    assert.ok(shown.includes('Développer une expression'), shown)
  },

  async 'offers directives, components with their import, and skills'() {
    assert.ok((await complete('Texte\n\n:::de')).some((item) => label(item) === ':::definition'))
    const factor = (await complete('# A\n\n<Fac')).find((item) => label(item) === 'Factor')
    assert.ok(factor?.additionalTextEdits?.[0]?.newText.includes("from '@learning/exercises"))
    const skills = await complete('<Factor skill="algebra/exp')
    assert.ok(skills.some((item) => label(item) === 'algebra/expanding'))
  },

  async 'underlines an unknown skill and an id used twice'() {
    const { document } = await open('content/demo/index.mdx')
    const found = await until(
      () => vscode.languages.getDiagnostics(document.uri).filter((d) => d.source === 'learning'),
      (diagnostics) => diagnostics.length >= 2,
    )
    const messages = found.map((diagnostic) => diagnostic.message).join('\n')
    assert.match(messages, /algebra\/nope/)
    assert.match(messages, /ligne 11/)
  },

  async "outlines and folds the page's sections, directives and exercises"() {
    const { document } = await open('content/demo/index.mdx')
    const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
      'vscode.executeDocumentSymbolProvider',
      document.uri,
    )
    // The MDX extension adds its own headings, before or after ours: ours nest what each heading holds.
    const names = (list: vscode.DocumentSymbol[]): string[] =>
      list.flatMap((symbol) => [symbol.name, ...names(symbol.children)])
    const findChildren = (name: string) =>
      symbols
        .filter((symbol) => symbol.name === name && symbol.children.length > 0)
        .map((symbol) => names(symbol.children))
    const ours = ['definition · Racine', 'Factor #f', 'Encore', 'Expand #f']
    assert.ok(
      findChildren('Factoriser').some((children) => children.join() === ours.join()),
      JSON.stringify(findChildren('Factoriser')),
    )
    const ranges = await vscode.commands.executeCommand<vscode.FoldingRange[]>(
      'vscode.executeFoldingRangeProvider',
      document.uri,
    )
    assert.ok(
      ranges.some((range) => range.start === 6 && range.end === 8),
      JSON.stringify(ranges),
    )
  },

  async "colours a step's clauses, its code as TypeScript and its formulas as LaTeX"() {
    const document = await openInRepository('packages/exercises/math/geometry/AxisLength.step')
    assert.equal(document.languageId, 'step')
    const tokens = await vscode.commands.executeCommand<{ c: string; t: string }[]>(
      '_workbench.captureSyntaxTokens',
      document.uri,
    )
    const grade = tokens.find((token) => token.c === 'grade')
    assert.match(grade?.t ?? '', /keyword\.control\.step/)
    const isEqual = tokens.find((token) => token.c === 'isEqual')
    assert.match(isEqual?.t ?? '', /meta\.embedded\.expression\.step.*entity\.name\.function/)
    const coordinates = tokens.find((token) => token.c === 'coordinates')
    assert.match(coordinates?.t ?? '', /markup\.math\.inline\.step/)
  },

  async 'underlines in a step what TypeScript finds wrong, and compiles it when saved'() {
    const path = 'packages/exercises/vscode-test.step'
    const step = [
      "import * as v from 'valibot'",
      '',
      'step Twice',
      '  data v.object({ x: v.number() })',
      "  inputs { y: 'exact' }",
      '  prompt',
      '    Que vaut le double de $${x}$\u202f?',
      '    attempt $y =$ {fields.y}',
      '  grade y.isEqual(2 * z)',
    ].join('\n')
    await writeFile(join(repository, path), step)
    try {
      const document = await openInRepository(path)
      const found = await until(
        () => vscode.languages.getDiagnostics(document.uri).filter((d) => d.source === 'step'),
        (diagnostics) => diagnostics.length > 0,
        // A type check of the step and all it imports.
        60,
      )
      assert.match(found[0]?.message ?? '', /Property 'z' does not exist/)
      assert.equal(document.getText(found[0]!.range), 'z')
      const compiled = await vscode.workspace.fs.stat(
        vscode.Uri.file(join(repository, `${path}.tsx`)),
      )
      assert.ok(compiled.size > 0)
    } finally {
      await rm(join(repository, path), { force: true })
      await rm(join(repository, `${path}.tsx`), { force: true })
    }
  },

  async 'opens the preview with an MDX page, and not again once closed'() {
    await open('content/demo/index.mdx')
    const tab = await until(findPreviewTab, Boolean)
    assert.equal(tab?.label, 'Aperçu /demo')
    await vscode.window.tabGroups.close(tab)
    await vscode.window.showTextDocument(
      await vscode.workspace.openTextDocument({ language: 'mdx', content: '# Autre' }),
    )
    await open('content/demo/index.mdx')
    await wait(1000)
    assert.equal(findPreviewTab(), undefined)
  },

  async 'opens the preview of the page being edited, at its address'() {
    await open('content/demo/index.mdx')
    await vscode.commands.executeCommand('learning.preview')
    const tab = await until(findPreviewTab, Boolean)
    assert.equal(tab?.label, 'Aperçu /demo')
  },
}

export async function run() {
  await vscode.extensions.getExtension('ecam-brussels.learning-vscode')?.activate()
  const failures: string[] = []
  for (const [name, test] of Object.entries(tests)) {
    try {
      await test()
      console.log(`✓ ${name}`)
    } catch (error) {
      console.log(`✗ ${name}`)
      failures.push(`${name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (failures.length > 0) throw new Error(failures.join('\n\n'))
}
