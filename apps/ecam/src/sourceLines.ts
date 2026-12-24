import { isServer } from '@solidjs/web'

/**
 * In development, VS Code's preview (`packages/vscode`) shows a page in a frame:
 * a double click on a block of it tells VS Code the line its source starts it on (`sourceLines` in `@learning/mdx`),
 * unless the click is in a field, as a student's would be.
 */
if (!isServer && import.meta.env.DEV && window.parent !== window) {
  document.addEventListener('dblclick', (event) => {
    const target = event.target as Element | null
    if (target?.closest('input, textarea, select, button, a, math-field, [contenteditable]')) return
    const line = Number(target?.closest('[data-line]')?.getAttribute('data-line'))
    // Only to VS Code's webview, whose origin changes with each panel.
    const parent = location.ancestorOrigins[0]
    if (line && parent?.startsWith('vscode-webview://'))
      window.parent.postMessage({ type: 'learning:source', line, path: location.pathname }, parent)
  })
}
