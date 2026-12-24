import { directives } from '@learning/mdx/directives'
import { findFormula } from '@learning/mdx/formulas'
import { findLatexError } from '@learning/mdx/katex'
import * as vscode from 'vscode'
import { findAddress, findHeading } from './address'
import { renderFormula } from './render'

const languages = ['mdx', 'typescript', 'typescriptreact', 'javascript', 'javascriptreact']

/** A file's path from the repository's root, whatever folder VS Code opened. */
const findRepositoryPath = (uri: vscode.Uri) =>
  /(?:^|\/)((?:content|apps\/ecam\/src\/routes)\/.*)$/.exec(uri.path)?.[1] ?? ''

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
const hover: vscode.HoverProvider = {
  provideHover(document, position) {
    const source = document.getText()
    const formula = findFormula(source, document.offsetAt(position), document.languageId === 'mdx')
    if (!formula?.latex) return undefined
    const range = new vscode.Range(
      document.positionAt(formula.start),
      document.positionAt(formula.end),
    )
    const error = findLatexError(formula.latex, formula.display)
    if (error)
      return new vscode.Hover(new vscode.MarkdownString('$(error) ', true).appendText(error), range)
    const svg = renderFormula(formula.latex, formula.display, formulaColor())
    const image = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
    return new vscode.Hover(new vscode.MarkdownString(`![](${image})`), range)
  },
}

/** The site's directives after the colons that open one, `:::`, with what each is. */
const directiveCompletion: vscode.CompletionItemProvider = {
  provideCompletionItems(document, position) {
    const before = document.lineAt(position).text.slice(0, position.character)
    if (!/^\s*:{3,}[a-z]*$/.test(before)) return undefined
    return Object.entries(directives).map(([name, { kind, in: parents }]) => {
      const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Keyword)
      item.detail = parents ? `${kind}, dans ${parents.join(', ')}` : kind
      return item
    })
  },
}

/**
 * A page beside its source, as the development server shows it:
 * it follows the file being edited, and in a page's prose the heading being read.
 * Vite's hot reload brings each change saved.
 */
class Preview {
  panel: vscode.WebviewPanel | undefined
  address: string | undefined
  heading: number | undefined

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
      })
    }
    void this.follow(vscode.window.activeTextEditor)
  }

  async follow(editor: vscode.TextEditor | undefined) {
    if (!this.panel || !editor) return
    const address = findAddress(findRepositoryPath(editor.document.uri))
    if (!address) return
    const heading =
      editor.document.languageId === 'mdx'
        ? findHeading(editor.document.getText(), editor.visibleRanges[0]?.start.line ?? 0)
        : undefined
    if (address === this.address && heading === this.heading) return
    const first = this.address === undefined
    this.address = address
    this.heading = heading
    this.panel.title = `Aperçu ${address}`
    const site = (await vscode.env.asExternalUri(vscode.Uri.parse(siteUrl()))).toString()
    const url = new URL(address, site)
    if (heading !== undefined) url.hash = String(heading)
    // The extension asks the server where it runs, in the container; the webview, in VS Code's window.
    if (first) this.panel.webview.html = renderPreview(url.origin, await checkSite(siteUrl()))
    void this.panel.webview.postMessage({ url: url.href })
  }
}

const siteUrl = () =>
  vscode.workspace.getConfiguration('learning').get<string>('siteUrl') ?? 'http://localhost:3000'

/** Whether the development server answers, or what to tell whoever previews a page. */
async function checkSite(site: string) {
  try {
    await fetch(site, { method: 'HEAD', signal: AbortSignal.timeout(3000) })
    return undefined
  } catch {
    return `Le serveur de développement ne répond pas à ${site}\u00a0: lancez \`bun run dev\`, puis rouvrez l'aperçu.`
  }
}

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/**
 * The webview: a frame for the page, whose address the extension sends.
 * A change of heading only changes the hash, which scrolls without reloading the page.
 */
function renderPreview(origin: string, problem: string | undefined) {
  const nonce = crypto.randomUUID()
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${origin}; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'">
<style>
  html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; }
  iframe { border: 0; width: 100%; height: 100%; background: white; }
  p { padding: 1rem; font-family: var(--vscode-font-family); }
</style>
</head>
<body>
${problem ? `<p>${escape(problem)}</p>` : '<iframe title="Aperçu"></iframe>'}
<script nonce="${nonce}">
  const frame = document.querySelector('iframe')
  window.addEventListener('message', ({ data }) => {
    if (frame && frame.src !== data.url) frame.src = data.url
  })
</script>
</body>
</html>`
}

export function activate(context: vscode.ExtensionContext) {
  const preview = new Preview()
  let scrolling: ReturnType<typeof setTimeout> | undefined
  context.subscriptions.push(
    vscode.languages.registerHoverProvider(languages, hover),
    vscode.languages.registerCompletionItemProvider('mdx', directiveCompletion, ':'),
    vscode.commands.registerCommand('learning.preview', () => preview.show()),
    vscode.window.onDidChangeActiveTextEditor((editor) => void preview.follow(editor)),
    vscode.window.onDidChangeTextEditorVisibleRanges(({ textEditor }) => {
      clearTimeout(scrolling)
      scrolling = setTimeout(() => void preview.follow(textEditor), 200)
    }),
  )
}
