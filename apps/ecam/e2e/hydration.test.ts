// Every page as the server renders it, then hydrated in Chrome, as a guest and as an admin:
// fails on a server error, and on what Solid reports in the browser when the page differs from what the server sent
// (see "Server rendering" in AGENTS.md). Run in its own folder, without the app's happy-dom preload.
import { Glob, type Subprocess } from 'bun'
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test'
import { routePathFromFile } from 'filesystem-routing'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pageFolders } from '../pageFolders.js'
import { admin, artifacts, startSite, type Site } from './site'
import { symapiDown } from './symapi'

setDefaultTimeout(20 * 60_000)

/** Every page's address, as `pages.test.tsx` finds them; pages with parameters are left out. */
const pages = pageFolders
  .flatMap((folder) => [...new Glob('**/*.{mdx,tsx}').scanSync(folder)])
  .filter((file) => !file.startsWith('node_modules/'))
  .filter((file) => {
    const name = file
      .split('/')
      .pop()!
      .replace(/\.(mdx|tsx)$/, '')
    return !name.startsWith('_') && !name.includes('.') && !file.includes('[')
  })
  .map((file) => routePathFromFile(`/${file.replace(/\.(mdx|tsx)$/, '')}`).replace(/(?<=.)\/$/, ''))
  .concat('/no-page-here')
  // HYDRATION_ONLY=part of an address checks only those pages.
  .filter((page) => page.includes(Bun.env.HYDRATION_ONLY ?? ''))
  .sort()

/** Pages that refuse a guest by failing their query: an error they show by design. */
const membersOnly = ['/reports']

type Cookie = { name: string; value: string }
let site: Site
let adminCookie: Cookie

beforeAll(async () => {
  site = await startSite('down')
  adminCookie = await site.signIn(admin)
})

afterAll(async () => {
  await site.stop()
  // HYDRATION_LOG=file keeps the server's whole output, stack traces included.
  if (Bun.env.HYDRATION_LOG) writeFileSync(Bun.env.HYDRATION_LOG, site.log.join('\n'))
})

/** What the server printed while rendering a page that tells of a problem, SymAPI's absence apart. */
const serverProblems = (lines: string[]) =>
  lines
    .filter((line) => /error|SSR_|cannot be (parsed|serialized)/i.test(line))
    .filter((line) => !/^\s+(at|in) |what it means|agent repair/.test(line))
    .filter((line) => !line.includes(symapiDown))

test('the server renders every page without errors', async () => {
  const problems: string[] = []
  for (const [user, cookie] of [
    ['guest', undefined],
    ['admin', adminCookie],
  ] as const) {
    for (const page of pages) {
      if (!cookie && membersOnly.includes(page)) continue
      const from = site.log.length
      const res = await fetch(site.url + page, {
        headers: cookie ? { Cookie: `${cookie.name}=${cookie.value}` } : {},
      })
      await res.text()
      // What the server logs about a page may follow its last bytes.
      await Bun.sleep(200)
      if (res.status !== 200) problems.push(`${user} ${page}: status ${res.status}`)
      for (const line of serverProblems(site.log.slice(from)))
        problems.push(`${user} ${page}: ${line}`)
    }
  }
  expect(problems.join('\n')).toBe('')
})

test('every page hydrates in Chrome without a mismatch or an error', async () => {
  const chrome = await Chrome.launch()
  const problems: string[] = []
  const from = site.log.length
  try {
    for (const [user, cookie] of [
      ['guest', undefined],
      ['admin', adminCookie],
    ] as const) {
      const context = await chrome.context(site.url, cookie)
      const queue = pages.filter((page) => cookie !== undefined || !membersOnly.includes(page))
      const stalled: string[] = []
      const worker = async () => {
        let tab = await context.tab()
        for (let page = queue.shift(); page; page = queue.shift()) {
          try {
            // Once each: a figure may report the same one at every point it draws.
            for (const problem of new Set(await tab.load(site.url + page))) {
              problems.push(`${user} ${page}: ${problem}`)
            }
          } catch {
            // A tab stops answering when its page loops, but also when a shared runner starves it of CPU.
            // Closed, it no longer slows the other tabs, and its page is loaded again once they are done.
            stalled.push(page)
            await tab.close()
            tab = await context.tab()
          }
        }
        await tab.close()
      }
      await Promise.all(Array.from({ length: 4 }, worker))
      for (const page of stalled) {
        const tab = await context.tab()
        try {
          for (const problem of await tab.load(site.url + page)) {
            problems.push(`${user} ${page}: ${problem}`)
          }
        } catch (error) {
          problems.push(
            `${user} ${page}: ${(error as Error).message} again when loaded alone: stuck in a loop?`,
          )
        }
        await tab.close()
      }
    }
  } finally {
    await chrome.close()
  }
  // Server functions the pages called: four tabs at a time, so their errors can't be told apart by page.
  for (const line of serverProblems(site.log.slice(from)))
    problems.push(`server, while pages loaded: ${line}`)
  expect(problems.join('\n')).toBe('')
})

/** What Solid reports when hydration fails: keys the server didn't send, nodes it sent that nothing claimed, HTML the parser moved. */
const hydrationProblem = /hydrat|INVALID_HTML_NESTING|unclaimed/i

/**
 * What Solid measures rather than a mistake it finds: waits, reruns and sizes, which vary with the machine's load.
 * Any other code of its diagnostics (`node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`) fails the test.
 */
const measured = new Set([
  'ABANDONED_FLIGHTS',
  'ASYNC_WATERFALL',
  'FALLBACK_FLASH',
  'GRAPH_GROWTH',
  'HOT_SCOPE_FANOUT',
  'HOT_SCOPE_RERUNS',
  'HOT_SCOPE_TIME',
  'HUGE_FAN_IN',
  'HUGE_FAN_OUT',
  'LONG_HOLD',
  'OPTIMISTIC_REVERTED',
  'SILENT_HOLD',
  'SSR_BOUNDARY_WATERFALL',
  'STACKED_HOLDS',
  'UNSTABLE_LIST_IDENTITY',
  'UNSTABLE_MEMO_OUTPUT',
  'WASTED_RECOMPUTE',
  'WIDE_SCOPE_DEPS',
])

/** Screenshots taken, which number their files: guests and admins see the same pages. */
let shots = 0

/** Headless Chrome, driven through the DevTools protocol. */
class Chrome {
  private id = 0
  private pending = new Map<number, (message: Message) => void>()
  private listeners = new Set<(message: Message) => void>()

  private constructor(
    private process: Subprocess,
    private profile: string,
    private socket: WebSocket,
  ) {
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data)) as Message
      if (message.id !== undefined) this.pending.get(message.id)?.(message)
      else this.listeners.forEach((listener) => listener(message))
    }
  }

  static async launch() {
    const binary = ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser']
      .map((name) => Bun.which(name))
      .find(Boolean)
    if (!binary) throw new Error('The hydration test needs Chrome or Chromium')
    const profile = mkdtempSync(join(tmpdir(), 'hydration-chrome-'))
    const process = Bun.spawn(
      [
        binary,
        '--headless=new',
        '--remote-debugging-port=0',
        `--user-data-dir=${profile}`,
        '--no-first-run',
        '--no-default-browser-check',
        // Neither GitHub's runners nor a container, such as the dev container, let Chrome create its sandbox.
        ...(Bun.env.CI || existsSync('/.dockerenv') ? ['--no-sandbox'] : []),
        'about:blank',
      ],
      { stdout: 'ignore', stderr: Bun.file(join(profile, 'stderr.log')) },
    )
    // Chrome writes the port it chose in its profile.
    let port: string | undefined
    // A runner's first start can take a while.
    for (let i = 0; i < 300 && !port; i++) {
      await Bun.sleep(100)
      try {
        port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]
      } catch {
        // Not written yet.
      }
    }
    if (!port) {
      process.kill()
      throw new Error(
        `Chrome did not start:\n${await Bun.file(join(profile, 'stderr.log'))
          .text()
          .catch(() => '')}`,
      )
    }
    const { webSocketDebuggerUrl } = (await (
      await fetch(`http://127.0.0.1:${port}/json/version`)
    ).json()) as { webSocketDebuggerUrl: string }
    const socket = new WebSocket(webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      socket.onopen = resolve
      socket.onerror = reject
    })
    return new Chrome(process, profile, socket)
  }

  /** Fails after a minute without an answer: a page stuck in a loop never answers its tab's commands. */
  send(method: string, params: object = {}, sessionId?: string) {
    const id = ++this.id
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`Chrome did not answer ${method} within a minute`))
      }, 60_000)
      this.pending.set(id, (message) => {
        clearTimeout(timeout)
        this.pending.delete(id)
        if (message.error) reject(new Error(`${method}: ${message.error.message}`))
        else resolve(message.result ?? {})
      })
      this.socket.send(JSON.stringify({ id, method, params, sessionId }))
    })
  }

  listen(listener: (message: Message) => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** A browser context of its own, like a private window, signed in with `cookie`. */
  async context(url: string, cookie?: Cookie) {
    const { browserContextId } = await this.send('Target.createBrowserContext')
    if (cookie) {
      await this.send('Storage.setCookies', { browserContextId, cookies: [{ ...cookie, url }] })
    }
    return { tab: () => this.tab(browserContextId as string) }
  }

  private async tab(browserContextId: string) {
    const { targetId } = await this.send('Target.createTarget', {
      url: 'about:blank',
      browserContextId,
    })
    const { sessionId } = (await this.send('Target.attachToTarget', {
      targetId,
      flatten: true,
    })) as { sessionId: string }
    await this.send('Runtime.enable', {}, sessionId)
    await this.send('Page.enable', {}, sessionId)
    // To tell, when a page stalls, which requests it still waits for.
    await this.send('Network.enable', {}, sessionId)
    const evaluate = async (expression: string) =>
      (
        (await this.send('Runtime.evaluate', { expression, returnByValue: true }, sessionId)) as {
          result: { value: unknown }
        }
      ).result.value

    /** Saves what the tab shows in `artifacts`, which CI keeps when the test fails, and returns where. */
    const screenshot = async (url: string) => {
      const { data } = (await this.send('Page.captureScreenshot', {}, sessionId)) as {
        data: string
      }
      const file = join(
        artifacts,
        `hydration${new URL(url).pathname.replaceAll('/', '_')}-${++shots}.png`,
      )
      mkdirSync(artifacts, { recursive: true })
      writeFileSync(file, Buffer.from(data, 'base64'))
      return file
    }

    return {
      /** Closes the tab, even one whose page no longer answers: the browser closes it. */
      close: () => this.send('Target.closeTarget', { targetId }).catch(() => undefined),
      /** Loads a page and returns the problems it reported, once its exercises have replaced their placeholders. */
      load: async (url: string) => {
        const problems: string[] = []
        // Set by the listener, which TypeScript doesn't follow.
        let loaded = false as boolean
        const inFlight = new Map<string, string>()
        const stop = this.listen((message) => {
          if (message.sessionId !== sessionId) return
          if (message.method === 'Page.loadEventFired') loaded = true
          const request = message.params as { requestId: string; request?: { url: string } }
          if (message.method === 'Network.requestWillBeSent')
            inFlight.set(request.requestId, request.request!.url)
          if (
            message.method === 'Network.loadingFinished' ||
            message.method === 'Network.loadingFailed'
          )
            inFlight.delete(request.requestId)
          const text = describe(message)
          if (text && !text.includes(symapiDown)) problems.push(text)
        })
        try {
          await this.send('Page.navigate', { url }, sessionId)
          // The dev server compiles a page's exercises on their first visit, slowly on a shared runner.
          const deadline = Date.now() + 180_000
          while (Date.now() < deadline) {
            await Bun.sleep(250)
            if (!loaded) continue
            // Scrolls to what is still busy: a page renders an exercise only once the reader comes near it.
            // What isn't displayed, such as a later step of `:::steps`, renders once the reader shows it.
            const busy = await evaluate(`(() => {
              const busy = [...document.querySelectorAll('[aria-busy="true"]')]
                .find((element) => element.getClientRects().length > 0)
              busy?.scrollIntoView()
              return busy !== undefined
            })()`)
            if (!busy) break
          }
          if (Date.now() >= deadline) {
            // What it still waited for: the elements still busy, and the requests still unanswered.
            const busy = (await evaluate(
              `[...document.querySelectorAll('[aria-busy="true"]')]
                .filter((e) => e.getClientRects().length > 0)
                .map((e) => e.outerHTML.slice(0, 200))`,
            )) as string[]
            problems.push(
              [
                `its exercises did not appear within three minutes${loaded ? '' : ', nor its load event'}`,
                ...busy.map((html) => `  still busy: ${html}`),
                ...[...inFlight.values()].map((url) => `  still waiting for: ${url}`),
                `  screenshot: ${await screenshot(url)}`,
              ].join('\n'),
            )
          }
          // Errors of what renders last, such as an exercise's first effects.
          await Bun.sleep(1000)
        } finally {
          stop()
        }
        return problems
      },
    }
  }

  async close() {
    this.socket.close()
    this.process.kill()
    await this.process.exited
    rmSync(this.profile, { recursive: true, force: true })
  }
}

type Message = {
  id?: number
  method?: string
  sessionId?: string
  params?: Record<string, unknown>
  result?: Record<string, unknown>
  error?: { message: string }
}

/** A problem a page reported: an uncaught error, an error it logged, or a hydration warning; nothing else. */
function describe(message: Message): string | undefined {
  if (message.method === 'Runtime.exceptionThrown') {
    const details = message.params!.exceptionDetails as {
      text: string
      exception?: { description?: string }
    }
    return `uncaught: ${details.exception?.description ?? details.text}`
  }
  if (message.method !== 'Runtime.consoleAPICalled') return undefined
  const { type, args, stackTrace } = message.params as {
    type: string
    args: RemoteObject[]
    stackTrace?: { callFrames: { url: string }[] }
  }
  const text = args.map(show).join(' ')
  if (fromRouter(text, stackTrace?.callFrames ?? [])) return undefined
  const code = /^\[([A-Z]+(?:_[A-Z]+)+)\]/.exec(text)?.[1]
  if (type === 'warning' && code && !measured.has(code)) {
    // With the component and the line it names, without its links to Solid's documentation.
    const [first, ...details] = text.split('\n')
    return [`${type}: ${first}`, ...details.filter((line) => /^\s+(in|at) /.test(line))].join('\n')
  }
  if (type === 'error' || (type === 'warning' && hydrationProblem.test(text))) {
    return `${type}: ${text.split('\n')[0]}`
  }
  return undefined
}

/**
 * The router's params and search params (`createMemoObject` in @solidjs/router 2.0.1)
 * create a property's memo under the router the first time a page reads it, which Solid reports:
 * nothing a page can change.
 */
const fromRouter = (text: string, frames: { url: string }[]) =>
  text.startsWith('[RUN_WITH_ANCESTOR_OWNER]') &&
  frames.some((frame) => frame.url.includes('/@solidjs/router/'))

type RemoteObject = {
  subtype?: string
  value?: unknown
  description?: string
  preview?: { properties: { name: string; value?: string }[] }
}

/** A logged value as text: an object by its first properties, as the console previews them. */
function show(arg: RemoteObject) {
  if (arg.preview && arg.subtype !== 'error') {
    return `{ ${arg.preview.properties.map((p) => `${p.name}: ${p.value ?? '…'}`).join(', ')} }`
  }
  if (typeof arg.value === 'string') return arg.value
  return arg.description ?? JSON.stringify(arg.value)
}
