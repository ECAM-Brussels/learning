// What a teacher sees in VS Code on a page of a course (`page.ts`), the extension running there (`run.ts`).
import assert from 'node:assert/strict'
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

const axisLength = 'packages/exercises/math/geometry/AxisLength.step'

/** A file of the repository, open, whatever folder VS Code opened. */
async function openInRepository(path: string) {
  const document = await vscode.workspace.openTextDocument(vscode.Uri.file(join(repository, path)))
  await vscode.window.showTextDocument(document)
  return document
}

/** What completion offers at `offset` of a document, once it offers `expected`, or after a minute. */
async function completeAt(document: vscode.TextDocument, offset: number, expected: string) {
  return until(
    async () =>
      (
        await vscode.commands.executeCommand<vscode.CompletionList>(
          'vscode.executeCompletionItemProvider',
          document.uri,
          document.positionAt(offset),
        )
      ).items.map(label),
    (labels) => labels.includes(expected),
    60,
  )
}

/** Inserts `text` at `offset` of a document, unsaved, for `check`, then reverts the file. */
async function whileTyped(
  document: vscode.TextDocument,
  offset: number,
  text: string,
  check: () => Promise<void>,
) {
  const edit = new vscode.WorkspaceEdit()
  edit.insert(document.uri, document.positionAt(offset), text)
  await vscode.workspace.applyEdit(edit)
  try {
    await check()
  } finally {
    await vscode.commands.executeCommand('workbench.action.files.revert')
  }
}

const tests: Record<string, () => Promise<void>> = {
  // First, while no `.step` file has started the language server.
  async 'starts the step language server once an open page gets its first step block'() {
    const { document } = await open('content/demo/index.mdx')
    await whileTyped(
      document,
      document.getText().length,
      '\n\n```step A\ngrad attempt.isEqual(4)\n```\n',
      async () => {
        const found = await until(
          () =>
            vscode.languages
              .getDiagnostics(document.uri)
              .filter((d) => d.message.includes('grad`')),
          (diagnostics) => diagnostics.length > 0,
          60,
        )
        assert.equal(document.getText(found[0]!.range), 'grad')
      },
    )
  },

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
    // A page opens on its text, its imports folded.
    const editor = vscode.workspace.getConfiguration('editor', { languageId: 'mdx' })
    assert.equal(editor.get('foldingImportsByDefault'), true)
  },

  async "runs TypeScript's native server, as the repository's editor does, which reads no .step file"() {
    assert.equal(vscode.workspace.getConfiguration('typescript').get('experimental.useTsgo'), true)
    const native = vscode.extensions.getExtension('typescriptteam.native-preview')
    await native?.activate()
    assert.ok(native?.isActive)
  },

  async "colours a step's clauses, its code as TypeScript and its formulas as LaTeX"() {
    const document = await openInRepository(axisLength)
    assert.equal(document.languageId, 'step')
    const tokens = await vscode.commands.executeCommand<{ c: string; t: string }[]>(
      '_workbench.captureSyntaxTokens',
      document.uri,
    )
    const grade = tokens.find((token) => token.c === 'grade')
    assert.match(grade?.t ?? '', /keyword\.control\.step/)
    const abs = tokens.find((token) => token.c === 'abs')
    assert.match(abs?.t ?? '', /meta\.embedded\.expression\.step.*entity\.name\.function/)
    const coordinates = tokens.find((token) => token.c === 'coordinates')
    assert.match(coordinates?.t ?? '', /markup\.math\.inline\.step/)
    const reversed = tokens.find((token) => token.c === 'reversed')
    assert.match(reversed?.t ?? '', /entity\.name\.function\.step/)
  },

  async "colours a grade's verdicts as TypeScript, chosen by if and else, and the words of its conditions"() {
    const document = await openInRepository(
      'packages/exercises/math/geometry/RightTriangleAngle.step',
    )
    const tokens = await vscode.commands.executeCommand<{ c: string; t: string }[]>(
      '_workbench.captureSyntaxTokens',
      document.uri,
    )
    const grade = tokens.findIndex((token) => token.c.trim() === 'grade')
    const branch = tokens.slice(grade).find((token) => token.c.trim() === 'else if')
    assert.match(branch?.t ?? '', /keyword\.control\.step/)
    const rounding = tokens.slice(grade).find((token) => token.c === 'isRoundingOf')
    assert.match(rounding?.t ?? '', /meta\.embedded\.expression\.step.*entity\.name\.function/)
    const and = tokens.slice(grade).find((token) => token.c.trim() === 'and')
    assert.match(and?.t ?? '', /keyword\.control\.step/)
  },

  async 'colours a mistake a helper finds, and those a diagnosis lists below with'() {
    const lines = async (path: string) => {
      const document = await openInRepository(path)
      return vscode.commands.executeCommand<{ c: string; t: string }[]>(
        '_workbench.captureSyntaxTokens',
        document.uri,
      )
    }
    const norm = await lines('packages/exercises/math/geometry/VectorNorm.step')
    const helper = norm.findIndex((token) => token.c.trim() === 'distanceMistakes.lengthsAdded')
    assert.match(norm[helper]?.t ?? '', /entity\.name\.function\.step/)
    const from = norm.slice(0, helper).findLast((token) => token.c.trim() !== '')
    assert.ok(from)
    assert.equal(from.c.trim(), 'from')
    assert.match(from.t, /keyword\.control\.step/)
    const derivative = await lines('packages/exercises/math/calculus/Derivative.step')
    const name = derivative.findIndex((token) => token.c.trim() === 'trig-sign')
    assert.match(derivative[name]?.t ?? '', /entity\.name\.function\.step/)
    const holder = derivative.findIndex((token) => token.c.trim() === 'with')
    assert.match(derivative[holder]?.t ?? '', /keyword\.control\.step/)
    const caseHelper = derivative.slice(holder).find((token) => token.c === 'diagnoseDerivative')
    assert.match(caseHelper?.t ?? '', /meta\.embedded\.expression\.step.*entity\.name\.function/)
  },

  async "colours a Python exercise's code as Python, and tells what its clauses do on hover"() {
    const document = await openInRepository('content/SA4T/02-dynamic-programming/_knapsack.step')
    const tokens = await vscode.commands.executeCommand<{ c: string; t: string }[]>(
      '_workbench.captureSyntaxTokens',
      document.uri,
    )
    const def = tokens.find((token) => token.c === 'def')
    assert.match(def?.t ?? '', /meta\.embedded\.python\.step.*storage\.type\.function\.python/)
    const check = tokens.find((token) => token.c === 'check')
    assert.match(check?.t ?? '', /keyword\.control\.step/)
    const code = tokens.find((token) => token.c === '`i`')
    assert.match(code?.t ?? '', /markup\.inline\.raw\.step/)
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      'vscode.executeHoverProvider',
      document.uri,
      document.positionAt(document.getText().indexOf('  check ') + 2),
    )
    assert.match(
      hovers.flatMap((hover) => hover.contents.map(readContent)).join('\n'),
      /`check` is followed by the text of a check/,
    )
  },

  async "shows a name's type and a keyword's meaning on hover, in a step"() {
    const document = await openInRepository(axisLength)
    const hoverAt = async (text: string, offset = 0) => {
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
        'vscode.executeHoverProvider',
        document.uri,
        document.positionAt(document.getText().indexOf(text) + offset),
      )
      return hovers.flatMap((hover) => hover.contents.map(readContent)).join('\n')
    }
    // TypeScript's server reads the project the first time: wait for it.
    const type = await until(
      () => hoverAt('grade attempt', 'grade '.length),
      (shown) => shown.includes('Expr'),
      60,
    )
    assert.match(type, /attempt: Expr/)
    assert.match(await hoverAt('  expected = ', 2), /expected: Expr/)
    assert.match(await hoverAt('      mistake', 6), /`mistake` ends a path through the feedback/)
    assert.match(await hoverAt('    else [on-the-axis]', 4), /`else` is followed by the steps/)
  },

  async 'underlines a mistake in a step as it is typed, before it is saved'() {
    const document = await openInRepository(axisLength)
    const at = document.getText().indexOf('added if attempt == (coordinateQ') + 'added if '.length
    const edit = new vscode.WorkspaceEdit()
    edit.replace(
      document.uri,
      new vscode.Range(document.positionAt(at), document.positionAt(at + 'attempt'.length)),
      'attmept',
    )
    await vscode.workspace.applyEdit(edit)
    try {
      const found = await until(
        () =>
          vscode.languages
            .getDiagnostics(document.uri)
            .filter((d) => d.message.includes('attmept')),
        (diagnostics) => diagnostics.length > 0,
        60,
      )
      assert.match(found[0]?.message ?? '', /Did you mean 'attempt'/)
      assert.equal(document.getText(found[0]!.range), 'attmept')
    } finally {
      await vscode.commands.executeCommand('workbench.action.files.revert')
    }
  },

  async 'underlines a clause that a step does not know, as it is typed'() {
    const document = await openInRepository(axisLength)
    const at = document.getText().indexOf('  grade ') + 2
    const edit = new vscode.WorkspaceEdit()
    edit.replace(
      document.uri,
      new vscode.Range(document.positionAt(at), document.positionAt(at + 5)),
      'grad',
    )
    await vscode.workspace.applyEdit(edit)
    try {
      const found = await until(
        () =>
          vscode.languages.getDiagnostics(document.uri).filter((d) => d.message.includes('grad`')),
        (diagnostics) => diagnostics.length > 0,
        60,
      )
      assert.equal(document.getText(found[0]!.range), 'grad')
    } finally {
      await vscode.commands.executeCommand('workbench.action.files.revert')
    }
  },

  async "offers a step's inputs after [ on the answer's line"() {
    const document = await openInRepository(axisLength)
    const items = await until(
      async () =>
        (
          await vscode.commands.executeCommand<vscode.CompletionList>(
            'vscode.executeCompletionItemProvider',
            document.uri,
            document.positionAt(document.getText().indexOf('=$ [attempt]') + '=$ ['.length),
            '[',
          )
        ).items.map(label),
      (labels) => labels.includes('attempt'),
      60,
    )
    assert.ok(items.includes('attempt'), items.join())
  },

  async "offers the step's names and the module's after a bare #, and underlines it until a value follows"() {
    const document = await openInRepository(axisLength)
    const at =
      document.getText().indexOf('Calcule la longueur $#names$.') +
      'Calcule la longueur $#names$.'.length
    await whileTyped(document, at, ' #', async () => {
      const items = await completeAt(document, at + 2, 'findAxis')
      for (const name of ['names', 'expected', 'axis', 'findAxis', 'NegativeHint'])
        assert.ok(items.includes(name), `${name} in ${items.join()}`)
      // The mistake of the `#` itself: a test before may leave one of its own edit, which the server reports late.
      const found = await until(
        () =>
          vscode.languages
            .getDiagnostics(document.uri)
            .filter(
              (d) => d.source === 'step' && d.message.includes('write \\# for the sign itself'),
            ),
        (diagnostics) => diagnostics.length > 0,
        60,
      )
      assert.equal(document.getText(found[0]!.range), '#')
    })
  },

  async 'offers the members of a value after #value., which may yet end a sentence'() {
    const document = await openInRepository(axisLength)
    const at =
      document.getText().indexOf('Calcule la longueur $#names$.') +
      'Calcule la longueur $#names$.'.length
    await whileTyped(document, at, ' #axis.', async () => {
      const items = await completeAt(document, at + ' #axis.'.length, 'coordinates')
      assert.deepEqual(items.toSorted(), ['coordinates', 'index', 'letter', 'name'])
    })
  },

  async 'indents the line that Enter opens after a keyword that starts a block'() {
    const document = await openInRepository(axisLength)
    const editor = vscode.window.activeTextEditor!
    const line = document.positionAt(document.getText().indexOf('  prompt\n')).line
    editor.selection = new vscode.Selection(line, 8, line, 8)
    await vscode.commands.executeCommand('type', { text: '\n' })
    try {
      assert.equal(document.lineAt(line + 1).text, '    ')
    } finally {
      await vscode.commands.executeCommand('workbench.action.files.revert')
    }
  },

  async 'writes +- typed after == as ±, and gives it back when undone'() {
    const document = await openInRepository(axisLength)
    const editor = vscode.window.activeTextEditor!
    const at = document.positionAt(document.getText().indexOf('  prompt\n'))
    await editor.edit((edit) => edit.insert(at, '  grade attempt == 2 \n'))
    const end = document.lineAt(at.line).range.end
    editor.selection = new vscode.Selection(end, end)
    const read = () => document.lineAt(at.line).text
    try {
      for (const text of '+-0.1') await vscode.commands.executeCommand('type', { text })
      assert.equal(await until(read, (line) => line.includes('±')), '  grade attempt == 2 ±0.1')
      await vscode.commands.executeCommand('undo')
      await vscode.commands.executeCommand('undo')
      assert.equal(await until(read, (line) => line.includes('+-')), '  grade attempt == 2 +-')
    } finally {
      await vscode.commands.executeCommand('workbench.action.files.revert')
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

  async 'shows on hover what a shared text says, where a step says it'() {
    const { document, find } = await open('content/demo/_texts.step')
    const at = find('#halve').translate(0, 2)
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      'vscode.executeHoverProvider',
      document.uri,
      at,
    )
    const text = hovers.flatMap((hover) => hover.contents.map(readContent)).join('\n')
    assert.match(text, /text halve\n {2}Divise par deux\./)
  },

  async 'opens the .step file in place of the compiled step, where the step is declared'() {
    const { document } = await open('content/demo/_steps.step.tsx')
    const at = new vscode.Position(1, 0)
    await vscode.window.showTextDocument(document, { selection: new vscode.Selection(at, at) })
    const editor = await until(
      () => vscode.window.activeTextEditor,
      (active) => active?.document.fileName.endsWith('_steps.step') ?? false,
    )
    assert.ok(editor?.document.fileName.endsWith('_steps.step'))
    assert.equal(editor?.selection.active.line, 0)
  },

  async 'opens the preview of the page being edited, at its address'() {
    await open('content/demo/index.mdx')
    await vscode.commands.executeCommand('learning.preview')
    const tab = await until(findPreviewTab, Boolean)
    assert.equal(tab?.label, 'Aperçu /demo')
  },

  async "reads a page's step block as a step: a name's type on hover, a mistake underlined as it is typed"() {
    const document = await openInRepository('content/doc/steps/files.mdx')
    // The page shows the block's code, then the block itself, which the page asks.
    const grade = document.getText().lastIndexOf('\ngrade attempt == expected') + '\ngrade '.length
    const hover = async () =>
      (
        await vscode.commands.executeCommand<vscode.Hover[]>(
          'vscode.executeHoverProvider',
          document.uri,
          document.positionAt(grade),
        )
      )
        .flatMap((each) => each.contents.map(readContent))
        .join('\n')
    assert.match(await until(hover, (shown) => shown.includes('Expr'), 60), /attempt: Expr/)
    const at = grade + 'attempt == '.length
    const edit = new vscode.WorkspaceEdit()
    edit.replace(
      document.uri,
      new vscode.Range(document.positionAt(at), document.positionAt(at + 'expected'.length)),
      'expeted',
    )
    await vscode.workspace.applyEdit(edit)
    try {
      const found = await until(
        () =>
          vscode.languages
            .getDiagnostics(document.uri)
            .filter((d) => d.message.includes('expeted')),
        (diagnostics) => diagnostics.length > 0,
        60,
      )
      assert.equal(document.getText(found[0]!.range), 'expeted')
    } finally {
      await vscode.commands.executeCommand('workbench.action.files.revert')
    }
  },

  async "describes a page step block's keywords and offers them there, without the page's own completions"() {
    const document = await openInRepository('content/doc/steps/files.mdx')
    const tokens = await vscode.commands.executeCommand<{ c: string; t: string }[]>(
      '_workbench.captureSyntaxTokens',
      document.uri,
    )
    // As in a `.step` file: the block's clauses as keywords, its code as TypeScript.
    assert.ok(
      tokens.some(
        (token) => token.c.trim() === 'grade' && token.t.includes('keyword.control.step'),
      ),
    )
    assert.ok(
      tokens.some(
        (token) =>
          token.c.trim() === '==' &&
          /meta\.embedded\.expression\.step.*keyword\.operator/.test(token.t),
      ),
    )
    // The block the page shows, not the samples of its code.
    const fence = document.getText().indexOf('ce qui donne\u00a0:\n\n```step SineDerivative\n') + 16
    const grade = document.getText().indexOf('\ngrade attempt == expected', fence) + 1
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      'vscode.executeHoverProvider',
      document.uri,
      document.positionAt(grade + 2),
    )
    const shown = hovers.flatMap((hover) => hover.contents.map(readContent)).join('\n')
    assert.match(shown, /`grade`/)
    // What the step leaves out, after its name on the fence.
    const hints = await vscode.commands.executeCommand<vscode.InlayHint[]>(
      'vscode.executeInlayHintProvider',
      document.uri,
      new vscode.Range(document.positionAt(fence), document.positionAt(grade)),
    )
    assert.deepEqual(
      hints.map((hint) => hint.label),
      ['data {} · inputs attempt: expr'],
    )
    const end = document.getText().indexOf('\n```', grade)
    await whileTyped(document, end, '\n\nmigr', async () => {
      const labels = await completeAt(document, end + '\n\nmigr'.length, 'migration')
      assert.ok(labels.includes('migration'))
      assert.ok(!labels.some((name) => name.startsWith(':::')))
    })
  },

  async "indents the line that Enter opens after a keyword, in a page's step block"() {
    const document = await openInRepository('content/doc/steps/files.mdx')
    const editor = vscode.window.activeTextEditor!
    const fence = document.getText().indexOf('ce qui donne\u00a0:\n\n```step SineDerivative\n')
    const prompt = document.getText().indexOf('\nprompt\n', fence) + 1
    const line = document.positionAt(prompt).line
    editor.selection = new vscode.Selection(line, 6, line, 6)
    await vscode.commands.executeCommand('type', { text: '\n' })
    try {
      assert.equal(document.lineAt(line + 1).text, '  ')
    } finally {
      await vscode.commands.executeCommand('workbench.action.files.revert')
    }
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
