import { findStepBlock, readStepBlock } from '@learning/mdx/fence'
import { findFormula } from '@learning/mdx/formulas'
import { findLatexError } from '@learning/mdx/katex'
import {
  addImport,
  complete,
  describe,
  diagnose,
  fold,
  outline,
  type PageSymbol,
  type Span,
} from '@learning/mdx/language'
import {
  describeKeyword,
  describeText,
  listDefaultClauses,
  listKeywords,
  listTexts,
} from '@learning/step/keywords'
import { typesPlusMinus } from '@learning/step/language'
import { readPageSteps } from '@learning/step/page'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createConnection } from 'node:net'
import { dirname, join } from 'node:path'
import * as vscode from 'vscode'
import { LanguageClient, TransportKind } from 'vscode-languageclient/node'
import { findAddress } from './address'
import { renderFormula } from './render'
import { findSourceLine } from './source'

const languages = ['mdx', 'typescript', 'typescriptreact', 'javascript', 'javascriptreact']

/** A file's path from the repository's root, whatever folder VS Code opened. */
const findRepositoryPath = (uri: vscode.Uri) =>
  /(?:^|\/)((?:content|apps\/ecam\/src\/routes)\/.*)$/.exec(uri.path)?.[1] ?? ''

const toRange = (document: vscode.TextDocument, span: Span) =>
  new vscode.Range(document.positionAt(span.start), document.positionAt(span.end))

const formulaColor = () =>
  [vscode.ColorThemeKind.Dark, vscode.ColorThemeKind.HighContrast].includes(
    vscode.window.activeColorTheme.kind,
  )
    ? '#e6e6e6'
    : '#1f1f1f'

/**
 * The formula under the mouse, drawn,
 * or why the site can't show it, as KaTeX says, since MathJax, which draws it here, accepts more.
 */
const formulaHover: vscode.HoverProvider = {
  provideHover(document, position) {
    const source = document.getText()
    const formula = findFormula(source, document.offsetAt(position), document.languageId === 'mdx')
    if (!formula?.latex) return undefined
    const range = toRange(document, formula)
    const error = findLatexError(formula.latex, formula.display)
    if (error)
      return new vscode.Hover(new vscode.MarkdownString('$(error) ', true).appendText(error), range)
    const svg = renderFormula(formula.latex, formula.display, formulaColor())
    const image = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
    return new vscode.Hover(new vscode.MarkdownString(`![](${image})`), range)
  },
}

/** A skill's name in `skill="…"` (`@learning/mdx/language`). */
const skillHover: vscode.HoverProvider = {
  provideHover(document, position) {
    const described = describe(document.getText(), document.offsetAt(position))
    if (!described) return undefined
    return new vscode.Hover(new vscode.MarkdownString(described.text), toRange(document, described))
  },
}

const completionKinds = {
  component: vscode.CompletionItemKind.Snippet,
  directive: vscode.CompletionItemKind.Keyword,
  skill: vscode.CompletionItemKind.Value,
}

/** Components with the import a course's page needs, the site's directives, and skills with their names. */
const completion: vscode.CompletionItemProvider = {
  provideCompletionItems(document, position) {
    const source = document.getText()
    // In a `step` block, the step's keywords and names (`stepKeywordCompletion`, the language server).
    if (findStepBlock(source, document.offsetAt(position))) return undefined
    return complete(source, document.offsetAt(position))?.map((offered) => {
      const item = new vscode.CompletionItem(offered.label, completionKinds[offered.kind])
      item.detail = offered.detail
      item.insertText = new vscode.SnippetString(offered.snippet)
      item.range = toRange(document, offered.range)
      item.filterText = offered.filter
      const edit = offered.import && addImport(source, offered.import)
      if (edit)
        item.additionalTextEdits = [vscode.TextEdit.replace(toRange(document, edit), edit.text)]
      return item
    })
  },
}

const symbolKinds = {
  heading: vscode.SymbolKind.String,
  directive: vscode.SymbolKind.Namespace,
  exercise: vscode.SymbolKind.Function,
}

/** The outline of a page, for VS Code's outline, breadcrumbs and `Ctrl+Shift+O`. */
const symbols: vscode.DocumentSymbolProvider = {
  provideDocumentSymbols(document) {
    const toSymbol = (symbol: PageSymbol): vscode.DocumentSymbol => {
      const converted = new vscode.DocumentSymbol(
        symbol.name,
        '',
        symbolKinds[symbol.kind],
        toRange(document, symbol),
        toRange(document, symbol.selection),
      )
      converted.children = symbol.children.map(toSymbol)
      return converted
    }
    return outline(document.getText()).map(toSymbol)
  },
}

const folding: vscode.FoldingRangeProvider = {
  provideFoldingRanges: (document) =>
    fold(document.getText()).map(
      ({ start, end, kind }) =>
        new vscode.FoldingRange(start, end, kind && vscode.FoldingRangeKind.Imports),
    ),
}

/** What is wrong in the MDX pages open, a moment after each change: unknown skills, ids used twice. */
function watchDiagnostics(context: vscode.ExtensionContext) {
  const collection = vscode.languages.createDiagnosticCollection('learning')
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const check = (document: vscode.TextDocument) => {
    if (document.languageId !== 'mdx') return
    const key = document.uri.toString()
    clearTimeout(timers.get(key))
    timers.set(
      key,
      setTimeout(() => {
        collection.set(
          document.uri,
          diagnose(document.getText()).map((found) => {
            const diagnostic = new vscode.Diagnostic(
              toRange(document, found),
              found.message,
              found.severity === 'error'
                ? vscode.DiagnosticSeverity.Error
                : vscode.DiagnosticSeverity.Warning,
            )
            diagnostic.source = 'learning'
            return diagnostic
          }),
        )
      }, 300),
    )
  }
  vscode.workspace.textDocuments.forEach(check)
  context.subscriptions.push(
    collection,
    vscode.workspace.onDidOpenTextDocument(check),
    vscode.workspace.onDidChangeTextDocument(({ document }) => check(document)),
    vscode.workspace.onDidCloseTextDocument((document) => collection.delete(document.uri)),
  )
}

/** The folder that holds `packages/step`, above a file, or `undefined` outside the repository. */
function findRepositoryRoot(path: string) {
  for (let folder = dirname(path); folder !== dirname(folder); folder = dirname(folder))
    if (existsSync(join(folder, 'packages/step/cli.ts'))) return folder
  return undefined
}

/**
 * Keeps the `.step.tsx` beside each `.step` file, which git ignores, up to date:
 * the editor's TypeScript reads it in place of the `.step` file that pages import,
 * the native one being unable to load a plugin that reads the `.step` file itself.
 * The repository's `bun run steps` writes them all, with the workspace's own code, and removes those left without a `.step` file:
 * once the extension starts, then whenever a `.step` file is saved, created or deleted, by the editor or by git.
 * The language server shows a file's errors as it is edited (`startStepServer`).
 */
function keepStepsCompiled(context: vscode.ExtensionContext) {
  const roots = new Set(
    (vscode.workspace.workspaceFolders ?? []).flatMap((folder) => {
      const root = findRepositoryRoot(join(folder.uri.fsPath, 'package.json'))
      return root ? [root] : []
    }),
  )
  const compile = (root: string) =>
    execFile('bun', [join(root, 'packages', 'step', 'cli.ts')], { cwd: root })
  for (const root of roots) compile(root)
  // A checkout changes many files at once: one run once it is done.
  let waiting: ReturnType<typeof setTimeout> | undefined
  const changed = new Set<string>()
  const schedule = (uri: vscode.Uri) => {
    const root = uri.scheme === 'file' && findRepositoryRoot(uri.fsPath)
    if (!root) return
    changed.add(root)
    clearTimeout(waiting)
    waiting = setTimeout(() => {
      for (const each of changed) compile(each)
      changed.clear()
    }, 300)
  }
  const watcher = vscode.workspace.createFileSystemWatcher('**/*.step')
  context.subscriptions.push(
    watcher,
    watcher.onDidChange(schedule),
    watcher.onDidCreate(schedule),
    watcher.onDidDelete(schedule),
    { dispose: () => clearTimeout(waiting) },
  )
}

/**
 * Opens a `.step` file in place of the `.step.tsx` the compiler writes beside it, at the line it comes from,
 * when go-to-definition from a page leads there: what a teacher writes and reads is the `.step`.
 * The settings hide the compiled files from the explorer and the search (`.vscode/settings.json`).
 */
function openStepSource(editor: vscode.TextEditor | undefined) {
  const compiled = editor?.document
  if (!editor || !compiled?.fileName.endsWith('.step.tsx') || compiled.uri.scheme !== 'file') return
  if (!vscode.workspace.getConfiguration('learning').get<boolean>('openStepSource', true)) return
  const sourcePath = compiled.fileName.slice(0, -'.tsx'.length)
  if (!existsSync(sourcePath)) return
  void (async () => {
    const source = await vscode.workspace.openTextDocument(sourcePath)
    const line = findSourceLine(compiled.getText(), editor.selection.active.line, source.getText())
    const at = new vscode.Position(line, 0)
    const tab = vscode.window.tabGroups.activeTabGroup.activeTab
    await vscode.window.showTextDocument(source, {
      viewColumn: editor.viewColumn,
      selection: new vscode.Selection(at, at),
    })
    if (tab?.input instanceof vscode.TabInputText && tab.input.uri.fsPath === compiled.fileName)
      await vscode.window.tabGroups.close(tab)
  })()
}

/**
 * The workspace's TypeScript, for the language server of `.step` files, or VS Code's own:
 * the editor's may be the native one, which reads no `.step` file.
 */
function findTsdk() {
  for (const folder of vscode.workspace.workspaceFolders ?? []) {
    const tsdk = join(folder.uri.fsPath, 'node_modules', 'typescript', 'lib')
    if (existsSync(join(tsdk, 'typescript.js'))) return tsdk
  }
  return join(vscode.env.appRoot, 'extensions', 'node_modules', 'typescript', 'lib')
}

/** Whether a document is a `.step` file, or a page with `step` blocks, which the language server reads. */
const readsSteps = (document: vscode.TextDocument) =>
  document.languageId === 'step' ||
  (document.languageId === 'mdx' && /^(`{3,}|~{3,})step\b/m.test(document.getText()))

/**
 * The language server of `.step` files and pages' `step` blocks (`packages/step/server.ts`),
 * with TypeScript's errors as they are edited, types on hover, completion, go-to-definition and rename.
 */
function startStepServer(context: vscode.ExtensionContext) {
  // Once a `.step` file or a page with `step` blocks is open, or a page gets its first block:
  // the extension starts for MDX and TypeScript files too.
  if (!vscode.workspace.textDocuments.some(readsSteps)) {
    const start = (document: vscode.TextDocument) => {
      if (!readsSteps(document)) return
      opened.dispose()
      changed.dispose()
      startStepServer(context)
    }
    const opened = vscode.workspace.onDidOpenTextDocument(start)
    const changed = vscode.workspace.onDidChangeTextDocument(({ document }) => start(document))
    context.subscriptions.push(opened, changed)
    return
  }
  const module = context.asAbsolutePath(join('dist', 'server.js'))
  const client = new LanguageClient(
    'step',
    'Step',
    {
      run: { module, transport: TransportKind.ipc },
      debug: { module, transport: TransportKind.ipc },
    },
    {
      documentSelector: [{ language: 'step' }, { language: 'mdx' }],
      initializationOptions: { typescript: { tsdk: findTsdk() } },
    },
  )
  context.subscriptions.push({ dispose: () => void client.stop() })
  void client.start()
}

/** The `.step` source around a place of a document: a `.step` file whole, or the `step` block of a page that holds it. */
const readStepSource = (document: vscode.TextDocument, offset: number) =>
  document.languageId === 'step' ? document.getText() : readStepBlock(document.getText(), offset)

/** What a step leaves out is, after its name: `data {} · inputs attempt: expr` (`listDefaultClauses`). */
const stepDefaults: vscode.InlayHintsProvider = {
  provideInlayHints(document) {
    const text = document.getText()
    const source = document.languageId === 'step' ? text : readPageSteps(text)
    return listDefaultClauses(source).map((clause) => {
      const hint = new vscode.InlayHint(document.positionAt(clause.offset), clause.text)
      hint.paddingLeft = true
      hint.tooltip = 'Ce que l’exercice a sans le dire\u00a0: écrivez la clause pour le changer.'
      return hint
    })
  },
}

/** What a keyword of a `.step` file or a page's `step` block does (`@learning/step/keywords`). */
const stepKeywordHover: vscode.HoverProvider = {
  provideHover(document, position) {
    const offset = document.offsetAt(position)
    const source = readStepSource(document, offset)
    if (source === undefined) return undefined
    const described = describeKeyword(source, offset) ?? describeText(source, offset)
    if (!described) return undefined
    return new vscode.Hover(new vscode.MarkdownString(described.text), toRange(document, described))
  },
}

/**
 * The keywords a line of a `.step` file or a page's `step` block may start with, in the block its indentation puts it in,
 * and its texts after `#`.
 */
const stepKeywordCompletion: vscode.CompletionItemProvider = {
  provideCompletionItems(document, position) {
    const source = readStepSource(document, document.offsetAt(position))
    if (source === undefined) return undefined
    const line = document.lineAt(position.line).text.slice(0, position.character)
    // After `#`, the texts the file shares, which TypeScript doesn't know: the language server offers the rest.
    if (/(?:^|[^\\])#\w*$/.test(line))
      return listTexts(source).map((text) => {
        const item = new vscode.CompletionItem(text.signature, vscode.CompletionItemKind.Text)
        // `squareHint(side)` with a placeholder for each value it takes.
        item.insertText = new vscode.SnippetString(
          text.signature.replace(
            /\(([^()]*)\)/,
            (_, params: string) =>
              `(${params
                .split(',')
                .map((param, i) => `\${${i + 1}:${param.trim()}}`)
                .join(', ')})`,
          ),
        )
        item.documentation = new vscode.MarkdownString(`${text.doc ?? ''}\n\n${text.said}`)
        return item
      })
    if (!/^\s*(?:else\s+)?[a-z]*$/.test(line)) return undefined
    return listKeywords(source, document.offsetAt(position)).map((keyword) => {
      const item = new vscode.CompletionItem(keyword.name, vscode.CompletionItemKind.Keyword)
      item.documentation = new vscode.MarkdownString(keyword.summary)
      return item
    })
  },
}

/** `+-` typed as a tolerance becomes `±` (`typesPlusMinus`), in a `.step` file or a page's `step` block; undoing it gives `+-` back. */
async function writePlusMinus(event: vscode.TextDocumentChangeEvent) {
  const { document, contentChanges, reason } = event
  const [change] = contentChanges
  const editor = vscode.window.activeTextEditor
  if (reason !== undefined || contentChanges.length !== 1 || editor?.document !== document) return
  if (!['step', 'mdx'].includes(document.languageId)) return
  if (change?.text !== '-' || change.rangeLength !== 0) return
  const end = change.range.start.translate(0, 1)
  const range = new vscode.Range(end.translate(0, -Math.min(2, end.character)), end)
  // VS Code refuses an edit when a key comes before it: tried again on what is there then.
  for (let tries = 0; tries < 5; tries++) {
    if (!typesPlusMinus(document.lineAt(end.line).text.slice(0, end.character))) return
    if (readStepSource(document, document.offsetAt(end)) === undefined) return
    if (await editor.edit((edit) => edit.replace(range, '±'))) return
  }
}

/** What the preview's webview tells the extension. */
type FromWebview =
  | { type: 'source'; line: number; path: string }
  | { type: 'scrolled'; line: number }
  | { type: 'open'; url: string }
  | { type: 'start' }
  | { type: 'navigated'; path: string }

/**
 * A page beside its source, as the development server shows it:
 * it follows the file being edited, and an MDX page and its editor scroll together, line by line, either way.
 * Vite's hot reload brings each change saved; a double click on the page opens the line it comes from.
 */
class Preview {
  panel: vscode.WebviewPanel | undefined
  address: string | undefined
  /** Where the source opens, the column of the editor it follows. */
  column = vscode.ViewColumn.One

  /**
   * Whether whoever reads closed the preview: it then opens by itself no more in this window,
   * until they open it again.
   */
  dismissed = false

  show() {
    this.dismissed = false
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Beside, true)
    } else {
      this.adopt(
        vscode.window.createWebviewPanel(
          'learning.preview',
          'Aperçu',
          { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
          { enableScripts: true, retainContextWhenHidden: true },
        ),
      )
    }
    void this.follow(vscode.window.activeTextEditor)
  }

  adopt(panel: vscode.WebviewPanel) {
    this.panel = panel
    panel.onDidDispose(() => {
      this.panel = undefined
      this.address = undefined
      this.listening = undefined
      this.dismissed = true
    })
    void this.watchSite(panel)
    panel.webview.onDidReceiveMessage((message: FromWebview) => {
      if (message.type === 'source') void this.openSource(message.path, message.line)
      else if (message.type === 'scrolled') this.reveal(message.line)
      else if (message.type === 'start') void startServer()
      else if (message.type === 'navigated') void this.openPage(message.path)
      else void vscode.env.openExternal(vscode.Uri.parse(message.url))
    })
  }

  /**
   * The preview that VS Code brings back after a reload, with the address it showed (`state`),
   * unless the editor of a page is active.
   */
  async restore(panel: vscode.WebviewPanel, state: { url?: string } | undefined) {
    // Opened meanwhile, by itself, as its page's editor came back first.
    if (this.panel) {
      panel.dispose()
      return
    }
    panel.webview.options = { enableScripts: true }
    this.adopt(panel)
    const editor = vscode.window.activeTextEditor
    if (editor && findAddress(findRepositoryPath(editor.document.uri))) return this.follow(editor)
    if (state?.url) await this.open(new URL(state.url).pathname)
  }

  async follow(editor: vscode.TextEditor | undefined) {
    if (!editor) return
    const address = findAddress(findRepositoryPath(editor.document.uri))
    if (!address) return
    if (!this.panel) {
      // An MDX page only: a developer editing the app's pages in TypeScript asks for it.
      if (editor.document.languageId === 'mdx' && !this.dismissed && opensByItself()) this.show()
      return
    }
    if (editor.viewColumn) this.column = editor.viewColumn
    await this.open(address)
    this.scroll(editor)
  }

  /** The page at an address of the site, in the preview. */
  async open(address: string) {
    if (!this.panel || address === this.address) return
    const first = this.address === undefined
    this.address = address
    this.panel.title = `Aperçu ${address}`
    const site = (await vscode.env.asExternalUri(vscode.Uri.parse(siteUrl()))).toString()
    const url = new URL(address, site)
    // The extension asks the server where it runs, in the container; the webview, in VS Code's window.
    if (first) this.panel.webview.html = renderPreview(url.origin)
    void this.panel.webview.postMessage({ url: url.href, site: this.listening })
  }

  /** The line at the top of an MDX page's editor, counted from 1, for the page to scroll to. */
  scroll(editor: vscode.TextEditor) {
    if (!this.panel || editor.document.languageId !== 'mdx') return
    if (findAddress(findRepositoryPath(editor.document.uri)) !== this.address) return
    // The editor scrolls because the page did: sent back, the line would pull the page under the reader.
    if (Date.now() < this.followingPage) return
    const line = (editor.visibleRanges[0]?.start.line ?? 0) + 1
    void this.panel.webview.postMessage({ scroll: { line, lines: editor.document.lineCount } })
  }

  /** Whether the development server accepts connections, as last checked. */
  listening: boolean | undefined

  /**
   * Whether the development server answers, every 2 seconds while the preview is open:
   * the webview shows the page as soon as it does, and else a button to start it.
   */
  async watchSite(panel: vscode.WebviewPanel) {
    let listening: boolean | undefined
    // Until this panel closes, even if another opens meanwhile, which watches the server itself.
    while (this.panel === panel) {
      const now = await isListening(siteUrl())
      if (now !== listening && this.panel === panel) {
        listening = now
        this.listening = now
        void panel.webview.postMessage({ site: now })
      }
      await new Promise((resolve) => setTimeout(resolve, 2000))
    }
  }

  /** Until when the editor follows the page, which whoever reads it scrolls. */
  followingPage = 0

  /** The editor of the page previewed, scrolled to the line at the top of the page, counted from 1. */
  reveal(line: number) {
    const editor = vscode.window.visibleTextEditors.find(
      (shown) =>
        shown.document.languageId === 'mdx' &&
        findAddress(findRepositoryPath(shown.document.uri)) === this.address,
    )
    if (!editor) return
    this.followingPage = Date.now() + 200
    const position = new vscode.Position(line - 1, 0)
    editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.AtTop)
  }

  /** The MDX page at an address of the site, opened at a line, counted from 1. */
  async openSource(path: string, line: number) {
    const uri = await findSource(path)
    if (!uri) return
    const position = new vscode.Position(line - 1, 0)
    await vscode.window.showTextDocument(uri, {
      viewColumn: this.column,
      selection: new vscode.Range(position, position),
    })
  }

  /**
   * The source of the page a link in the preview led to, in the editor the preview follows:
   * the preview already shows it, and the reader keeps reading it.
   */
  async openPage(path: string) {
    const address = path.length > 1 ? path.replace(/\/$/, '') : path
    if (!this.panel || address === this.address) return
    this.address = address
    this.panel.title = `Aperçu ${address}`
    const uri = await findSource(address)
    if (uri)
      await vscode.window.showTextDocument(uri, { viewColumn: this.column, preserveFocus: true })
  }
}

/** The file of the page at an address of the site: its MDX, else its TSX. */
async function findSource(path: string) {
  const base = path === '/' ? '' : path.replace(/\/$/, '')
  for (const extension of ['mdx', 'tsx']) {
    const [uri] = await vscode.workspace.findFiles(
      `{content,apps/ecam/src/routes}{${base}.${extension},${base}/index.${extension}}`,
      '**/node_modules/**',
      1,
    )
    if (uri) return uri
  }
  return undefined
}

const opensByItself = () =>
  vscode.workspace.getConfiguration('learning').get<boolean>('openPreviewAutomatically') ?? true

const siteUrl = () =>
  vscode.workspace.getConfiguration('learning').get<string>('siteUrl') ?? 'http://localhost:3000'

/**
 * Whether the development server accepts connections: only its port, which answers at once,
 * when the first page it renders takes seconds, as long as Vite compiles what it needs.
 */
function isListening(site: string) {
  const url = new URL(site)
  const port = Number(url.port || (url.protocol === 'https:' ? 443 : 80))
  return new Promise<boolean>((resolve) => {
    // Either address: `localhost` may be IPv6 first, and Vite listen on IPv4 only.
    const socket = createConnection({ host: url.hostname, port, autoSelectFamily: true })
    const settle = (listening: boolean) => {
      socket.destroy()
      resolve(listening)
    }
    socket.setTimeout(1000, () => settle(false))
    socket.once('connect', () => settle(true))
    socket.once('error', () => settle(false))
  })
}

/**
 * The development server: the repository's task that VS Code runs as the folder opens (`.vscode/tasks.json`),
 * or `learning.serverCommand` in a terminal of its own; shown if it runs already.
 */
async function startServer() {
  const command = vscode.workspace.getConfiguration('learning').get<string>('serverCommand')
  if (!command) {
    const running = vscode.tasks.taskExecutions.find(
      (execution) => execution.task.name === serverTask,
    )
    const task = running
      ? undefined
      : (await vscode.tasks.fetchTasks({ type: 'shell' })).find(
          (found) => found.name === serverTask,
        )
    if (task) await vscode.tasks.executeTask(task)
    if (running || task) {
      vscode.window.terminals.find((terminal) => terminal.name.includes(serverTask))?.show(true)
      return
    }
  }
  const name = 'Serveur de développement'
  const existing = vscode.window.terminals.find((terminal) => terminal.name === name)
  if (existing && existing.exitStatus === undefined) {
    existing.show(true)
    return
  }
  const terminal = vscode.window.createTerminal({
    name,
    cwd: vscode.workspace.workspaceFolders?.[0]?.uri,
  })
  terminal.show(true)
  terminal.sendText(command || 'bun run dev')
}

const serverTask = 'Development server'

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/**
 * The webview: a bar of buttons above a frame for the page, whose address the extension sends.
 * It hands the page the line to scroll to, again when the page has loaded,
 * and the extension the line of what is double-clicked and the line the page shows at its top
 * once whoever reads it scrolls it (`apps/ecam/src/sourceLines.ts`).
 * Signing in goes through the development server's sign-in, which lets the frame keep its session.
 * While the server doesn't answer, it offers to start it, and loads the page once it does.
 */
function renderPreview(origin: string) {
  const nonce = crypto.randomUUID()
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${origin}; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'">
<style>
  html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); }
  body { display: flex; flex-direction: column; }
  nav { display: flex; gap: .25rem; align-items: center; padding: .25rem .5rem; border-bottom: 1px solid var(--vscode-panel-border); }
  nav span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--vscode-descriptionForeground); }
  button { cursor: pointer; border: 0; border-radius: 2px; padding: .2rem .5rem; color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
  button:hover { background: var(--vscode-button-secondaryHoverBackground); }
  iframe { flex: 1; border: 0; width: 100%; background: white; }
  iframe[hidden] { display: none; }
  section { padding: 1rem; }
  button.primary { padding: .4rem .8rem; color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button.primary:hover { background: var(--vscode-button-hoverBackground); }
</style>
</head>
<body>
<nav>
  <span title="Double-cliquez sur la page pour ouvrir la ligne d'où elle vient."></span>
  <button data-action="reload" title="Recharger la page">Recharger</button>
  <button data-action="sign-in" title="Voir la page comme un·e étudiant·e ou un·e enseignant·e">Se connecter…</button>
  <button data-action="open" title="Ouvrir la page dans le navigateur">Navigateur</button>
</nav>
<section hidden>
  <p>Le serveur de développement ne répond pas à ${escape(origin)}.</p>
  <p><button data-action="start" class="primary">Lancer le serveur</button></p>
  <p>La page s'affichera dès qu'il répondra.</p>
</section>
<iframe title="Aperçu"></iframe>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi()
  const frame = document.querySelector('iframe')
  const address = document.querySelector('nav span')
  const origin = ${JSON.stringify(origin)}
  const status = document.querySelector('section')
  let current = ''
  /** The address the frame shows, which it loads again once the server answers. */
  let loaded = ''
  let scroll
  const load = (url) => {
    loaded = url
    frame.src = url
    address.textContent = 'Chargement de ' + new URL(url).pathname + '…'
  }
  frame.addEventListener('load', () => {
    if (current) address.textContent = new URL(current).pathname
  })
  const sendScroll = () => {
    if (frame && scroll) frame.contentWindow.postMessage({ type: 'learning:scroll', ...scroll }, origin)
  }
  window.addEventListener('message', ({ data, origin: from }) => {
    if (from === origin) {
      if (data?.type === 'learning:source') vscode.postMessage({ type: 'source', line: data.line, path: data.path })
      if (data?.type === 'learning:scrolled') {
        vscode.postMessage({ type: 'scrolled', line: data.line })
        if (scroll) scroll = { ...scroll, line: data.line }
      }
      if (data?.type === 'learning:ready') sendScroll()
      // A link followed in the page: the extension opens its source, and the frame needs no reload to show it.
      if (data?.type === 'learning:navigated' && origin + data.path !== current) {
        current = loaded = origin + data.path
        address.textContent = data.path
        scroll = undefined
        vscode.setState({ url: current })
        vscode.postMessage({ type: 'navigated', path: data.path })
      }
      return
    }
    if (data?.scroll) {
      scroll = data.scroll
      sendScroll()
    }
    if (data?.url) {
      current = data.url
      // What VS Code hands back to the extension when it restores the preview after a reload.
      vscode.setState({ url: current })
    }
    if (data?.site === false) {
      status.hidden = false
      frame.hidden = true
      loaded = ''
    } else if (data?.site === true) {
      status.hidden = true
      frame.hidden = false
    }
    if (data?.site !== false && current && current !== loaded && !frame.hidden) load(current)
  })
  document.body.addEventListener('click', ({ target }) => {
    const action = target.closest('button')?.dataset.action
    if (action === 'reload') load(current)
    else if (action === 'start') vscode.postMessage({ type: 'start' })
    else if (action === 'open') vscode.postMessage({ type: 'open', url: current })
    else if (action === 'sign-in')
      frame.src = origin + '/api/auth/preview-sign-in?callbackURL=' + encodeURIComponent(new URL(current).pathname)
  })
</script>
</body>
</html>`
}

export function activate(context: vscode.ExtensionContext) {
  const preview = new Preview()
  // At most every 50 ms while the editor scrolls, and once it stops.
  let waiting: ReturnType<typeof setTimeout> | undefined
  let latest: vscode.TextEditor | undefined
  watchDiagnostics(context)
  keepStepsCompiled(context)
  startStepServer(context)
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((event) => void writePlusMinus(event)),
    vscode.languages.registerHoverProvider(languages, formulaHover),
    vscode.languages.registerHoverProvider(['step', 'mdx'], stepKeywordHover),
    vscode.languages.registerInlayHintsProvider(['step', 'mdx'], stepDefaults),
    vscode.languages.registerCompletionItemProvider(['step', 'mdx'], stepKeywordCompletion, '#'),
    vscode.languages.registerHoverProvider('mdx', skillHover),
    vscode.languages.registerCompletionItemProvider('mdx', completion, '<', ':', '"', '/'),
    vscode.languages.registerDocumentSymbolProvider('mdx', symbols),
    vscode.languages.registerFoldingRangeProvider('mdx', folding),
    vscode.commands.registerCommand('learning.preview', () => preview.show()),
    vscode.window.registerWebviewPanelSerializer('learning.preview', {
      deserializeWebviewPanel: (panel, state: { url?: string } | undefined) =>
        preview.restore(panel, state),
    }),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      openStepSource(editor)
      void preview.follow(editor)
    }),
    vscode.window.onDidChangeTextEditorVisibleRanges(({ textEditor }) => {
      latest = textEditor
      waiting ??= setTimeout(() => {
        waiting = undefined
        if (latest) preview.scroll(latest)
      }, 50)
    }),
  )
  openStepSource(vscode.window.activeTextEditor)
  // The page open as VS Code starts, whose editor activated the extension.
  void preview.follow(vscode.window.activeTextEditor)
}
