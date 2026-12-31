import { isServer } from '@solidjs/web'

/**
 * A deployment replaces the build's chunks, so a page opened before it imports files that no longer exist,
 * such as the next page's when the student follows a link.
 * Loading the page again gives it the new build's.
 *
 * Vite reports the failed import before the router has moved to the page that needed it:
 * the reload waits for the address to change, so that it opens the page the student was going to.
 * A failure outside a navigation, or a navigation that stays held on other data, reloads where it is after a while.
 * Once a reload has failed to help, as when the new build itself is broken, the error stays shown.
 */
const settle = 3000
const key = 'reloaded-after-deploy'
let reloading = false

// The playground's sandboxed frame, of an opaque origin, has no storage: the page around it reloads for both.
if (!isServer && origin !== 'null')
  addEventListener('vite:preloadError', () => {
    // A page's chunks fail together, each with an event of its own.
    if (reloading || Date.now() - Number(sessionStorage.getItem(key)) < 10_000) return
    reloading = true
    const from = location.href
    const started = Date.now()
    const timer = setInterval(() => {
      if (location.href === from && Date.now() - started < settle) return
      clearInterval(timer)
      sessionStorage.setItem(key, String(Date.now()))
      location.reload()
    }, 50)
  })
