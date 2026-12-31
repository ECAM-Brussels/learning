import { test as bunTest, expect } from 'bun:test'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import {
  chromium,
  webkit,
  type Browser,
  type BrowserContextOptions,
  type Locator,
  type Page,
  type Request,
} from 'playwright-core'
import { artifacts, type Site } from './site'
import { symapiDown } from './symapi'

/** Whether the scenarios run in WebKit, Safari's engine, rather than in Chrome (`E2E_BROWSER=webkit`). */
export const inWebKit = Bun.env.E2E_BROWSER === 'webkit'

/** The key of the editors' shortcuts: they take WebKit for Safari on a Mac, whatever system it runs on. */
export const commandKey = inWebKit ? 'Meta' : 'ControlOrMeta'

let shared: Promise<Browser> | undefined

/**
 * The machine's Chrome, or Playwright's WebKit, launched once for the whole run:
 * under Bun, a second Chrome launched in the same process may lose its pipe to Playwright, which then waits forever.
 * `setup.ts` closes it after the last file.
 */
export function useBrowser() {
  return (shared ??= inWebKit ? launchWebKit() : launchChrome())
}

export async function closeBrowser() {
  await (await shared)?.close()
}

/** WebKit runs on few systems: elsewhere, `E2E_WEBKIT` is the address of one in a container (`AGENTS.md`). */
function launchWebKit() {
  return Bun.env.E2E_WEBKIT ? webkit.connect(Bun.env.E2E_WEBKIT) : webkit.launch()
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

type OpenPage = { page: Page; save: (folder: string) => Promise<void> }
/** The pages of the scenario that runs, which it saves if it fails. */
const pages = new Set<OpenPage>()
let opened = 0

/**
 * A test that drives pages opened with `openPage`, in place of Bun's own, as Playwright extends its `test`.
 * If it fails, it leaves in `artifacts/<its name>` a Playwright trace of each page
 * (`bunx playwright-core show-trace <file>`), and a screenshot and the HTML of those still open,
 * with what a trace leaves out: the requests that got no answer, and the clicks the page received.
 */
export function test(name: string, run: () => Promise<void>) {
  bunTest(name, async () => {
    const folder = `${artifacts}/${name.replaceAll(/[^\w-]+/g, '-')}`
    rmSync(folder, { recursive: true, force: true })
    try {
      await run()
    } catch (error) {
      // A page closing meanwhile may not be saved: what failed still shows.
      await Promise.allSettled([...pages].map((open) => open.save(folder)))
      throw error
    } finally {
      pages.clear()
    }
  })
}

type RecordingWindow = Window & { receivedClicks: string[] }

/** Runs in the page: keeps the last mouse events it received, and on what. */
function recordClicks() {
  const received: string[] = ((window as unknown as RecordingWindow).receivedClicks = [])
  for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'submit']) {
    const record = ({ target }: Event) => {
      const element = target instanceof HTMLElement ? target : undefined
      const text = element?.innerText.trim().slice(0, 30) ?? ''
      received.push(`${Math.round(performance.now())} ms ${type} ${element?.tagName ?? ''} ${text}`)
      if (received.length > 50) received.shift()
    }
    window.addEventListener(type, record, { capture: true })
  }
}

/**
 * A page in a context of its own, like a private window, signed in as `email` if given.
 * `errors` collects what the page threw or logged as an error.
 * With SymAPI down, as the hydration test has it, its absence is expected.
 * `device` describes the screen, such as `phone`.
 */
export async function openPage(
  browser: Browser,
  site: Site,
  email?: string,
  device: BrowserContextOptions = {},
) {
  const context = await browser.newContext({
    ...device,
    baseURL: site.url,
    locale: 'fr-BE',
    // A page's times, such as an exam's, are Brussels's.
    timezoneId: 'Europe/Brussels',
  })
  // The dev server compiles a page's modules on its first visit, a heavy one in tens of seconds.
  context.setDefaultTimeout(Bun.env.E2E_BUILD ? 30_000 : 90_000)
  await context.tracing.start({ screenshots: true, snapshots: true })
  if (email) await context.addCookies([{ ...(await site.signIn(email)), url: site.url }])
  const page: Page = await context.newPage()
  const down = site.symapi === 'down'
  const errors: string[] = []
  const unanswered = new Set<string>()
  const nameRequest = (request: Request) => `${request.method()} ${request.url()}`
  page.on('request', (request) => unanswered.add(nameRequest(request)))
  page.on('requestfinished', (request) => unanswered.delete(nameRequest(request)))
  page.on('requestfailed', (request) => unanswered.delete(nameRequest(request)))
  await page.addInitScript(recordClicks)
  const id = ++opened
  let trace: Buffer | undefined
  const open: OpenPage = {
    page,
    async save(folder) {
      mkdirSync(folder, { recursive: true })
      if (!page.isClosed()) {
        const clicks = await page.evaluate(
          () => (window as unknown as RecordingWindow).receivedClicks,
        )
        writeFileSync(
          `${folder}/page-${id}.txt`,
          ['Unanswered requests', ...unanswered, '', 'Clicks', ...clicks].join('\n'),
        )
        await page.screenshot({ path: `${folder}/page-${id}.png`, fullPage: true })
        writeFileSync(`${folder}/page-${id}.html`, await page.content())
        await context.tracing.stop({ path: `${folder}/trace-${id}.zip` })
      } else if (trace) writeFileSync(`${folder}/trace-${id}.zip`, trace)
    },
  }
  pages.add(open)
  // WebKit reports what leaving a page cancels as it does a real failure, without saying which request it was:
  // the requests themselves tell them apart.
  const isVague = (text: string) =>
    inWebKit &&
    /^(Unhandled Promise Rejection: )?TypeError: (Load failed|Importing a module script failed\.)$/.test(
      text,
    )
  if (inWebKit) {
    page.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText ?? ''
      if (!/cancel|interrupted/i.test(reason)) errors.push(`${reason} ${request.url()}`)
    })
  }
  page.on('pageerror', (error) => {
    // A notice that observers wait for the next frame, which WebKit gives as an error and Chrome keeps to itself.
    if (error.message.startsWith('ResizeObserver loop') || isVague(String(error))) return
    errors.push(String(error))
  })
  page.on('console', (message) => {
    const text = message.text()
    // Told by the response below, which names the request.
    if (text.startsWith('Failed to load resource') || isVague(text)) return
    if (message.type() === 'error' && !(down && text.includes(symapiDown))) errors.push(text)
  })
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (response.status() >= 500 && !(down && url.pathname.includes('/symapiRequest')))
      errors.push(`${response.status()} ${url.pathname}`)
  })
  return {
    page,
    errors,
    /** Closes the page, keeping its trace in memory, should the scenario fail after. */
    async close() {
      const file = `${artifacts}/.trace-${process.pid}-${id}.zip`
      mkdirSync(artifacts, { recursive: true })
      await context.tracing.stop({ path: file })
      trace = Buffer.from(await Bun.file(file).arrayBuffer())
      rmSync(file, { force: true })
      await context.close()
    },
  }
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

/**
 * Scrolls to an exercise of the page, as a student does, and gives it once it has rendered:
 * a page renders an exercise far from the screen only once the reader comes near it.
 * Call it again after a reload, which may leave the page elsewhere.
 */
export async function scrollToExercise(page: Page, sequenceId: string) {
  const id = `exercise-${sequenceId}`
  // Scrolled from the page rather than with the locator, which fails when the exercise replaces its placeholder meanwhile.
  // Each try scrolls to another element of that id: a placeholder the server rendered may stay beside the exercise,
  // when the browser's clock, faked by a scenario, disagrees with the server's.
  await page.waitForFunction(
    ({ id, placeholder }) => {
      const found = Array.from(document.querySelectorAll(`[id="${id}"]`))
      const state = window as unknown as { scrollTries?: number }
      state.scrollTries = (state.scrollTries ?? 0) + 1
      found[state.scrollTries % Math.max(found.length, 1)]?.scrollIntoView()
      return found.some((element) => !element.querySelector(placeholder))
    },
    { id, placeholder: '[aria-busy="true"]' },
    { polling: 100 },
  )
  return page.locator(`#${id}`)
}

/**
 * Waits until the page has asked nothing of the server for half a second.
 * Playwright's own `networkidle` never comes in WebKit on a page with playgrounds.
 */
export async function waitUntilIdle(page: Page) {
  let last = Date.now()
  const pending = new Set<Request>()
  const start = (request: Request) => {
    last = Date.now()
    pending.add(request)
  }
  const end = (request: Request) => {
    last = Date.now()
    pending.delete(request)
  }
  page.on('request', start).on('requestfinished', end).on('requestfailed', end)
  await eventually(() => Promise.resolve(pending.size === 0 && Date.now() - last > 500), true)
  page.off('request', start).off('requestfinished', end).off('requestfailed', end)
}

/** Drags from a point of the window to another, holding still before letting go, as a hand does. */
export async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 10 })
  // JSXGraph ignores a move that comes within 40 ms of the one before, the last one included.
  await page.waitForTimeout(100)
  await page.mouse.move(...to)
  await page.mouse.up()
}

/** The mark beside a graded answer, as shown: those of a sequence's hidden exercises are left out. */
export const findMark = (exercise: Locator, mark: 'Correct' | 'Incorrect') =>
  exercise.getByRole('img', { name: mark, exact: true })

/**
 * Types a formula into a math field, as a student would.
 * MathLive takes over the field after it appears, and drops what was typed before: type again until it holds it.
 */
export async function typeFormula(field: Locator, latex: string) {
  await eventually(async () => {
    const value = await field.evaluate((el) => (el as HTMLInputElement).value)
    if (value === latex) return true
    await field.evaluate((el) => Object.assign(el as HTMLInputElement, { value: '' }))
    await field.focus()
    await field.page().keyboard.insertText(latex)
    return false
  }, true)
}
