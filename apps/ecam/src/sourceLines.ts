import { isServer } from '@solidjs/web'
import { findScrollTop } from './scrollToLine'

/**
 * In development, VS Code's preview (`packages/vscode`) shows a page in a frame,
 * whose blocks carry the line their source starts them on (`sourceLines` in `@learning/mdx`):
 * - a double click on a block tells VS Code its line, unless the click is in a field, as a student's would be;
 * - the page scrolls to the line at the top of the editor, which VS Code sends as it scrolls,
 *   and asks for it again once loaded, as after a change saved.
 * Only with VS Code's webview, whose origin changes with each panel.
 */
const parent = isServer ? undefined : location.ancestorOrigins[0]

if (!isServer && import.meta.env.DEV && parent?.startsWith('vscode-webview://')) {
  document.addEventListener('dblclick', (event) => {
    const target = event.target as Element | null
    if (target?.closest('input, textarea, select, button, a, math-field, [contenteditable]')) return
    const line = Number(target?.closest('[data-line]')?.getAttribute('data-line'))
    if (line)
      window.parent.postMessage({ type: 'learning:source', line, path: location.pathname }, parent)
  })

  /** The line the editor last showed at its top, and how many lines its source has. */
  let followed: { line: number; lines: number } | undefined
  const follow = () => {
    if (!followed) return
    // Not a hidden block, such as one of a closed tab, which has no place on the page.
    const shown = Array.from(document.querySelectorAll<HTMLElement>('[data-line]')).filter(
      (block) => block.getClientRects().length > 0,
    )
    const blocks = shown.map((block) => ({
      line: Number(block.dataset.line),
      top: block.getBoundingClientRect().top + scrollY,
    }))
    const bottom = document.documentElement.scrollHeight - innerHeight
    const top = findScrollTop(blocks, followed.line, { line: followed.lines + 1, top: bottom })
    // Below the navigation bar, which stays at the top of a wide page.
    const navbar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
    scrollTo({ top: top - navbar, behavior: 'instant' })
  }
  window.addEventListener(
    'message',
    (event: MessageEvent<{ type?: string; line?: number; lines?: number }>) => {
      if (event.origin !== parent || event.data.type !== 'learning:scroll') return
      followed = { line: event.data.line ?? 1, lines: event.data.lines ?? 1 }
      follow()
    },
  )
  // The page grows as its exercises render, near the screen: the line stays at the top meanwhile.
  new ResizeObserver(follow).observe(document.body)
  // Until whoever reads it scrolls the page themselves.
  for (const event of ['wheel', 'touchmove', 'keydown'])
    window.addEventListener(event, () => (followed = undefined), { passive: true })
  window.parent.postMessage({ type: 'learning:ready' }, parent)
}
