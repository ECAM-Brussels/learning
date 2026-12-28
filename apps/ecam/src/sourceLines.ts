import { isServer } from '@solidjs/web'
import { findLineAt, findScrollTop } from './scrollToLine'

/**
 * In development, VS Code's preview (`packages/vscode`) shows a page in a frame,
 * whose blocks carry the line their source starts them on (`sourceLines` in `@learning/mdx`):
 * - a double click on a block tells VS Code its line, unless the click is in a field, as a student's would be;
 * - the page scrolls to the line at the top of the editor, which VS Code sends as it scrolls,
 *   and asks for it again once loaded, as after a change saved;
 * - scrolled by whoever reads it, it sends the line at its top, for the editor to follow;
 * - a link followed in it sends the new address, for VS Code to open its source.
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

  /** The line the editor last showed at its top, while the page follows it. */
  let followed: number | undefined
  /** How many lines the source has, which VS Code sends with each line. */
  let lines = 1
  /** Where the page last scrolled itself: any other scroll is the reader's. */
  let scrolled: number | undefined

  /** The blocks shown, not a hidden one, such as one of a closed tab, which has no place on the page. */
  const measure = () => {
    const shown = Array.from(document.querySelectorAll<HTMLElement>('[data-line]')).filter(
      (block) => block.getClientRects().length > 0,
    )
    const blocks = shown.map((block) => ({
      line: Number(block.dataset.line),
      top: block.getBoundingClientRect().top + scrollY,
    }))
    const end = { line: lines + 1, top: document.documentElement.scrollHeight - innerHeight }
    // Below the navigation bar, which stays at the top of a wide page.
    const navbar =
      Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
    return { blocks, end, navbar }
  }

  const follow = () => {
    if (followed === undefined) return
    const { blocks, end, navbar } = measure()
    scrollTo({ top: findScrollTop(blocks, followed, end) - navbar, behavior: 'instant' })
    scrolled = scrollY
  }
  window.addEventListener(
    'message',
    (event: MessageEvent<{ type?: string; line?: number; lines?: number }>) => {
      if (event.origin !== parent || event.data.type !== 'learning:scroll') return
      followed = event.data.line ?? 1
      lines = event.data.lines ?? lines
      follow()
    },
  )
  // The page grows as its exercises render, near the screen: the line stays at the top meanwhile.
  new ResizeObserver(follow).observe(document.body)

  // Whoever reads the page scrolls it: it stops following the editor, which follows it instead.
  // At most every 50 ms, as the editor sends its line.
  let waiting: ReturnType<typeof setTimeout> | undefined
  window.addEventListener(
    'scroll',
    () => {
      if (scrolled !== undefined && Math.abs(scrollY - scrolled) <= 1) return
      scrolled = undefined
      followed = undefined
      waiting ??= setTimeout(() => {
        waiting = undefined
        const { blocks, end, navbar } = measure()
        const line = findLineAt(blocks, scrollY + navbar, end)
        window.parent.postMessage({ type: 'learning:scrolled', line }, parent)
      }, 50)
    },
    { passive: true },
  )
  window.parent.postMessage({ type: 'learning:ready' }, parent)

  // A link followed in the page, which VS Code opens the source of.
  // The Navigation API sees the router's navigations as well as a page loaded anew; TypeScript doesn't know it yet.
  const navigated = () =>
    window.parent.postMessage({ type: 'learning:navigated', path: location.pathname }, parent)
  ;(window as { navigation?: EventTarget }).navigation?.addEventListener(
    'navigatesuccess',
    navigated,
  )
  navigated()
}
