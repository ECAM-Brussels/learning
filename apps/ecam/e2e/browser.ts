import { expect } from 'bun:test'
import { existsSync } from 'node:fs'
import { chromium, type Browser, type Page } from 'playwright-core'
import type { Site } from './site'
import { symapiDown } from './symapi'

let chrome: Promise<Browser> | undefined

/**
 * The machine's Chrome (Playwright's own browsers aren't installed), launched once for the whole run:
 * under Bun, a second Chrome launched in the same process may lose its pipe to Playwright, which then waits forever.
 * `setup.ts` closes it after the last file.
 */
export function useChrome() {
  return (chrome ??= launchChrome())
}

export async function closeChrome() {
  await (await chrome)?.close()
}

function launchChrome() {
  const executablePath = ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser']
    .map((name) => Bun.which(name))
    .find(Boolean)
  if (!executablePath) throw new Error('Chrome or Chromium is needed for the browser tests')
  return chromium.launch({
    executablePath,
    // Chrome's sandbox needs namespaces that containers and CI runners don't give.
    args: Bun.env.CI || existsSync('/.dockerenv') ? ['--no-sandbox'] : [],
  })
}

/**
 * A page in a context of its own, like a private window, signed in as `email` if given.
 * `errors` collects what the page threw or logged as an error, SymAPI's absence apart.
 */
export async function openPage(browser: Browser, site: Site, email?: string) {
  const context = await browser.newContext({ baseURL: site.url, locale: 'fr-BE' })
  if (email) await context.addCookies([{ ...(await site.signIn(email)), url: site.url }])
  const page: Page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => {
    const text = message.text()
    // Told by the response below, which names the request.
    if (text.startsWith('Failed to load resource')) return
    if (message.type() === 'error' && !text.includes(symapiDown)) errors.push(text)
  })
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (response.status() >= 500 && !url.pathname.includes('/symapiRequest'))
      errors.push(`${response.status()} ${url.pathname}`)
  })
  return { page, errors, close: () => context.close() }
}

/**
 * Waits until `read` gives `expected`, as the page catches up, then fails with what it last gave.
 * Bun's `expect` doesn't wait as Playwright's does, which only its own runner provides.
 */
export async function eventually<T>(read: () => Promise<T>, expected: T, timeout = 15_000) {
  const end = Date.now() + timeout
  let value = await read()
  while (!Bun.deepEquals(value, expected) && Date.now() < end) {
    await Bun.sleep(100)
    value = await read()
  }
  expect(value as unknown).toEqual(expected)
}
