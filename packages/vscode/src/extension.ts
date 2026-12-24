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
import { createConnection } from 'node:net'
import * as vscode from 'vscode'
import { findAddress } from './address'
import { renderFormula } from './render'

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
    fold(document.getText()).map(({ start, end }) => new vscode.FoldingRange(start, end)),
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

/** What the preview's webview tells the extension. */
type FromWebview =
  | { type: 'source'; line: number; path: string }
  | { type: 'scrolled'; line: number }
  | { type: 'open'; url: string }
  | { type: 'start' }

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

  show() {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Beside, true)
    } else {
      this.panel = vscode.window.createWebviewPanel(
        'learning.preview',
        'Aperçu',
        { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
        { enableScripts: true, retainContextWhenHidden: true },
      )
      this.panel.onDidDispose(() => {
        this.panel = undefined
        this.address = undefined
        this.listening = undefined
      })
      void this.watchSite(this.panel)
      this.panel.webview.onDidReceiveMessage((message: FromWebview) => {
        if (message.type === 'source') void this.openSource(message.path, message.line)
        else if (message.type === 'scrolled') this.reveal(message.line)
        else if (message.type === 'start') void startServer()
        else void vscode.env.openExternal(vscode.Uri.parse(message.url))
      })
    }
    void this.follow(vscode.window.activeTextEditor)
  }

  async follow(editor: vscode.TextEditor | undefined) {
    if (!this.panel || !editor) return
    const address = findAddress(findRepositoryPath(editor.document.uri))
    if (!address) return
    if (editor.viewColumn) this.column = editor.viewColumn
    if (address !== this.address) {
      const first = this.address === undefined
      this.address = address
      this.panel.title = `Aperçu ${address}`
      const site = (await vscode.env.asExternalUri(vscode.Uri.parse(siteUrl()))).toString()
      const url = new URL(address, site)
      // The extension asks the server where it runs, in the container; the webview, in VS Code's window.
      if (first) this.panel.webview.html = renderPreview(url.origin)
      void this.panel.webview.postMessage({ url: url.href, site: this.listening })
    }
    this.scroll(editor)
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
    const base = path === '/' ? '' : path.replace(/\/$/, '')
    const [uri] = await vscode.workspace.findFiles(
      `{content,apps/ecam/src/routes}{${base}.mdx,${base}/index.mdx}`,
      '**/node_modules/**',
      1,
    )
    if (!uri) return
    const position = new vscode.Position(line - 1, 0)
    await vscode.window.showTextDocument(uri, {
      viewColumn: this.column,
      selection: new vscode.Range(position, position),
    })
  }
}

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
      return
    }
    if (data?.scroll) {
      scroll = data.scroll
      sendScroll()
    }
    if (data?.url) current = data.url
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
  context.subscriptions.push(
    vscode.languages.registerHoverProvider(languages, formulaHover),
    vscode.languages.registerHoverProvider('mdx', skillHover),
    vscode.languages.registerCompletionItemProvider('mdx', completion, '<', ':', '"', '/'),
    vscode.languages.registerDocumentSymbolProvider('mdx', symbols),
    vscode.languages.registerFoldingRangeProvider('mdx', folding),
    vscode.commands.registerCommand('learning.preview', () => preview.show()),
    vscode.window.onDidChangeActiveTextEditor((editor) => void preview.follow(editor)),
    vscode.window.onDidChangeTextEditorVisibleRanges(({ textEditor }) => {
      latest = textEditor
      waiting ??= setTimeout(() => {
        waiting = undefined
        if (latest) preview.scroll(latest)
      }, 50)
    }),
  )
}
