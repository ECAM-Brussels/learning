/** What the page asks the frame to run: code from `compile`, with what the run needs. */
export type Request = {
  id: string
  /** The body of an async function, from `compile`. */
  code: string
  /** The addresses of the modules the code imports, loaded before it runs. */
  imports: string[]
  /** The code as written: errors show its lines. */
  source: string
  /** The lines `prompt()` reads, in order. */
  stdin: string[]
  /** Milliseconds the code may run for, from its `executing` step. */
  timeout: number
  /** The error of a run stopped by its timeout. */
  timeoutError: string
  /** Run by a check: the result is also given as a value that can be compared. */
  test?: boolean
  /** A CSS selector: the elements it matches once the run is over are reported. */
  query?: string
  /** The page stays shown: timers and intervals keep going after the run. */
  preview?: boolean
  /** What a check does in the page once the code has run, in order, before it reads the elements. */
  actions?: Action[]
  /** The exercise's server, which the code imports as `api` from `./api`. */
  api?: ApiRequest
  /**
   * Every state of the `query`'s elements is reported, from the `watch` action or else from the start,
   * not only the last one.
   */
  history?: boolean
}

/** The exercise's server, as the frame runs it. */
export type ApiRequest = {
  /** The source of a function without parameters that returns the server: an object of methods. */
  source: string
  /** Milliseconds before each call is answered, when calls aren't held. */
  delay: number
  /** Calls wait for a check's `respond` or `fail` action, rather than `delay`. */
  hold: boolean
}

/**
 * A click on the first element a selector matches, or text typed in it, replacing its value;
 * the answer or refusal of the calls to the server held so far, those of one method if given;
 * or the start of the page's recording, for checks of every state.
 */
export type Action =
  | { type: 'click'; selector: string }
  | { type: 'type'; selector: string; text: string }
  | { type: 'respond'; method?: string }
  | { type: 'fail'; method?: string; message?: string }
  | { type: 'watch' }

/**
 * An element the code left in the page, as a check reads it.
 * `visible` is false when it or a parent isn't displayed, as React hides what a fallback replaces.
 */
export type PageElement = {
  text: string
  html: string
  attributes: Record<string, string>
  visible: boolean
}

/**
 * A call the code made to the server, with its arguments.
 * `sent` and `answered` number the calls' events in the order they happened.
 */
export type ApiCall = {
  method: string
  args: unknown[]
  sent: number
  answered?: number
  failed?: boolean
}

export type Done = {
  /** The result, for a check: a copy that `postMessage` can send, with what it can't as text. */
  value?: unknown
  /** The elements matching the request's `query`. */
  elements?: PageElement[]
  /** With `history`, each state of those elements, in order. */
  history?: PageElement[][]
  /** The calls the code made to the server, in the order it made them. */
  calls?: ApiCall[]
}

/** What the frame tells the page. */
export type Message =
  | { status: 'ready' }
  | { status: 'size'; height: number; empty: boolean }
  | { id: string; status: 'importing' | 'executing' }
  | ({
      id: string
      status: 'done'
      result?: string
      stdout?: string
      error?: string
      /** The run goes on in its preview: later outputs replace this one. */
      live?: boolean
    } & Done)

/** What the runtime uses of the window it runs in: in tests, Bun's globals and a happy-dom document. */
export type Global = Pick<
  typeof globalThis,
  'setTimeout' | 'clearTimeout' | 'setInterval' | 'clearInterval'
> & { document?: Document; window?: unknown }

/**
 * Runs compiled code with what a page's code expects: `console`, `prompt`, `alert` and timers.
 * The page puts this function's source in each iframe, `(createRuntime)(window, load).listen(origin)`:
 * it must use nothing from outside its body, which a test checks by running it alone.
 * A run is over once its code has returned and the timeouts it set have fired,
 * or at its first error, or when its time is up.
 */
export function createRuntime(global: Global, load: (url: string) => Promise<unknown>) {
  type AsyncFunction = new (...args: string[]) => (...args: unknown[]) => Promise<unknown>
  const AsyncFunction = (async (value: unknown) => await value).constructor as AsyncFunction
  const FILE = 'student.js'
  const PARAMETERS = [
    'console',
    'prompt',
    'alert',
    'setTimeout',
    'clearTimeout',
    'setInterval',
    'clearInterval',
    'window',
    'document',
    '__learning_guard',
    '__learning_modules',
    '__learning_calls',
    '__learning_check',
    '__learning_root',
    '__learning_fail',
  ]
  /** Marks a value that `postMessage` can't send, kept as its text. */
  const TEXT = '__learning_text'
  /** The module `./api` becomes: `API_MODULE` in `compile.ts`. */
  const API_MODULE = 'learning:api'
  /** How long the page must stay unchanged after an action to be settled, while calls are held. */
  const QUIET = 350
  /** The longest a settling page is waited for. */
  const MAX_SETTLE = 3000

  const findLine = (stack: unknown) => {
    const text = typeof stack === 'string' ? stack : ''
    const match =
      new RegExp(`${FILE.replace('.', '\\.')}:(\\d+)`).exec(text) ??
      /> (?:Function|eval):(\d+)/.exec(text)
    return match ? Number(match[1]) : undefined
  }

  // The lines a function's header adds before its body, which differ from one browser to another.
  let header: Promise<number> | undefined
  const headerLines = () =>
    (header ??= new AsyncFunction(...PARAMETERS, `throw new Error()\n//# sourceURL=${FILE}`)()
      .then(() => 0)
      .catch((error: unknown) => (findLine((error as Error).stack) ?? 1) - 1))

  const identifier = /^[A-Za-z_$][\w$]*$/

  /**
   * A value as a console shows it: a string as is, unless inside another value,
   * `[1, 2]`, `{a: 1, b: 'x'}`, `Map(1) {'a' => 1}`, `[Function: carre]`.
   */
  function format(value: unknown, nested = false, depth = 0, seen = new Set<unknown>()): string {
    if (typeof value === 'string') {
      return nested
        ? `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`
        : value
    }
    if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value)
    if (typeof value === 'bigint') return `${value}n`
    if (typeof value === 'function') {
      const name = (value as { name?: string }).name
      if (/^class\b/.test(Function.prototype.toString.call(value)))
        return `[class ${name || '(anonymous)'}]`
      return name ? `[Function: ${name}]` : '[Function (anonymous)]'
    }
    if (typeof value !== 'object' || value === null) return String(value)
    if (seen.has(value)) return '[Circular]'
    const object = value as Record<string, unknown>
    if (typeof object[TEXT] === 'string' && Object.keys(object).length === 1) return object[TEXT]
    if (value instanceof Date)
      return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString()
    if (value instanceof RegExp) return String(value)
    if (
      value instanceof Error ||
      (typeof object.message === 'string' && typeof object.stack === 'string')
    ) {
      return `${typeof object.name === 'string' ? object.name : 'Error'}: ${String(object.message)}`
    }
    if (typeof object.then === 'function') return 'Promise {…}'
    if (typeof object.tagName === 'string' && typeof object.outerHTML === 'string') {
      return object.outerHTML.slice(0, object.outerHTML.indexOf('>') + 1)
    }
    const inner = (item: unknown) => format(item, true, depth + 1, seen)
    seen.add(value)
    try {
      if (Array.isArray(value)) {
        if (depth > 3) return '[Array]'
        const items = value.slice(0, 100).map(inner)
        if (value.length > 100) items.push(`… ${value.length - 100} more items`)
        return `[${items.join(', ')}]`
      }
      if (ArrayBuffer.isView(value) && 'length' in value) {
        const name = value.constructor.name
        return `${name}(${String(value.length)}) [${Array.from(value as unknown as ArrayLike<unknown>, inner).join(', ')}]`
      }
      if (value instanceof Map) {
        if (depth > 3) return '[Map]'
        const entries = [...value].map(([k, v]) => `${inner(k)} => ${inner(v)}`)
        return `Map(${value.size}) {${entries.join(', ')}}`
      }
      if (value instanceof Set) {
        if (depth > 3) return '[Set]'
        return `Set(${value.size}) {${[...value].map(inner).join(', ')}}`
      }
      const prototype = Object.getPrototypeOf(value) as { constructor?: { name?: string } } | null
      const name = prototype?.constructor?.name
      const prefix = name && name !== 'Object' ? `${name} ` : ''
      if (depth > 3) return `[${name || 'Object'}]`
      const entries = Object.keys(object).map(
        (key) => `${identifier.test(key) ? key : inner(key)}: ${inner(object[key])}`,
      )
      return entries.length === 0 ? `${prefix}{}` : `${prefix}{${entries.join(', ')}}`
    } finally {
      seen.delete(value)
    }
  }

  /** A copy of the value that `postMessage` can send: what it can't, functions or elements, as text. */
  function clone(value: unknown, seen = new Map<unknown, unknown>()): unknown {
    if (typeof value === 'function' || typeof value === 'symbol') return { [TEXT]: format(value) }
    if (typeof value !== 'object' || value === null) return value
    if (seen.has(value)) return seen.get(value)
    if (value instanceof Date || value instanceof RegExp) return value
    const object = value as Record<string, unknown>
    if (
      value instanceof Error ||
      typeof object.then === 'function' ||
      typeof object.nodeType === 'number'
    ) {
      return { [TEXT]: format(value) }
    }
    if (ArrayBuffer.isView(value) && 'length' in value) {
      return Array.from(value as unknown as ArrayLike<unknown>)
    }
    if (Array.isArray(value)) {
      const copy: unknown[] = []
      seen.set(value, copy)
      for (const item of value) copy.push(clone(item, seen))
      return copy
    }
    if (value instanceof Map) {
      const copy = new Map()
      seen.set(value, copy)
      for (const [k, v] of value) copy.set(clone(k, seen), clone(v, seen))
      return copy
    }
    if (value instanceof Set) {
      const copy = new Set()
      seen.set(value, copy)
      for (const item of value) copy.add(clone(item, seen))
      return copy
    }
    const copy: Record<string, unknown> = {}
    seen.set(value, copy)
    for (const key of Object.keys(object)) copy[key] = clone(object[key], seen)
    return copy
  }

  const errorText = (error: unknown) =>
    typeof error === 'object' && error !== null && 'message' in error
      ? `${(error as Error).name || 'Error'}: ${(error as Error).message}`
      : `Uncaught ${format(error, true)}`

  /** The error and the student's line where it was raised, as `TypeError: … à la ligne 3 : f(2)`. */
  async function describe(error: unknown, source: string) {
    const text = errorText(error)
    const line = findLine((error as { stack?: unknown } | null)?.stack)
    if (line === undefined) return text
    const number = line - (await headerLines())
    const code = source.split('\n')[number - 1]
    return code === undefined ? text : `${text}\n    à la ligne ${number} : ${code.trim()}`
  }

  /** The function whose error a run reports, set while a run is going on. */
  let fail: ((error: unknown) => void) | undefined

  async function run(request: Request, post: (message: Message) => void) {
    const { id } = request
    let stdout = ''
    /** Set once a preview's run is over: sends its output again, with what it printed since. */
    let update: (() => void) | undefined
    const print = (...values: unknown[]) => {
      stdout += `${values.map((value) => format(value)).join(' ')}\n`
      update?.()
    }
    const console = {
      log: print,
      info: print,
      debug: print,
      warn: print,
      error: print,
      dir: print,
      table: print,
      trace: print,
    }
    const stdin = [...request.stdin]
    const prompt = (message: unknown = '') => {
      stdout += String(message)
      const line = stdin.shift()
      if (line === undefined) {
        throw new Error("prompt() : le programme demande plus d'entrées que celles données")
      }
      stdout += `${line}\n`
      return line
    }

    let deadline = Infinity
    let count = 0
    // Set by the guard and the timer: `as boolean` keeps TypeScript from taking it as always false.
    let expired = false as boolean
    const timeoutError = new Error(request.timeoutError)
    // Once the time is up, every loop and call throws: a `catch` inside a loop can't keep it going.
    const guard = () => {
      if (expired || ((++count & 255) === 0 && Date.now() > deadline)) {
        expired = true
        throw timeoutError
      }
    }

    const timeouts = new Set<ReturnType<typeof setTimeout>>()
    const intervals = new Set<ReturnType<typeof setInterval>>()
    let returned = false
    let failure: { error: unknown } | undefined
    let finish: () => void = () => undefined
    const over = new Promise<void>((resolve) => (finish = resolve))
    const check = () => {
      if (failure || expired || (returned && timeouts.size === 0)) finish()
    }
    /** Set once a preview's run is over: shows an error raised later, by a handler or a timer. */
    let late: ((error: unknown) => void) | undefined
    const report = (error: unknown) => {
      if (late) {
        late(error)
        return
      }
      failure ??= { error }
      check()
    }
    const callback = (fn: unknown, args: unknown[]) => {
      try {
        if (typeof fn === 'function') (fn as (...args: unknown[]) => unknown)(...args)
      } catch (error) {
        report(error)
      }
    }
    const scope = {
      setTimeout: (fn: unknown, milliseconds?: number, ...args: unknown[]) => {
        const timer = global.setTimeout(() => {
          timeouts.delete(timer)
          callback(fn, args)
          check()
        }, milliseconds)
        timeouts.add(timer)
        return timer
      },
      clearTimeout: (timer: ReturnType<typeof setTimeout>) => {
        global.clearTimeout(timer)
        timeouts.delete(timer)
        check()
      },
      setInterval: (fn: unknown, milliseconds?: number, ...args: unknown[]) => {
        const timer = global.setInterval(() => callback(fn, args), milliseconds)
        intervals.add(timer)
        return timer
      },
      clearInterval: (timer: ReturnType<typeof setInterval>) => {
        global.clearInterval(timer)
        intervals.delete(timer)
      },
    }

    /** Calls a function on each list of arguments, for `expect.function(…).toBehaveLike`. */
    async function calls(fn: unknown, thunks: (() => unknown[])[]) {
      if (typeof fn !== 'function') return { missing: fn === undefined ? 'undefined' : typeof fn }
      const results: { value?: unknown; error?: string; printed: string }[] = []
      for (const thunk of thunks) {
        const mark = stdout.length
        try {
          const value = await (fn as (...args: unknown[]) => unknown)(...thunk())
          results.push({ value, printed: stdout.slice(mark) })
        } catch (error) {
          if (expired) throw error
          results.push({ error: errorText(error), printed: stdout.slice(mark) })
        }
      }
      return results
    }

    /** Runs a teacher's `check(f, ...arguments)` on each list of arguments, for `toPass`. */
    async function checkCalls(fn: unknown, checker: unknown, thunks: (() => unknown[])[]) {
      if (typeof fn !== 'function') return { missing: fn === undefined ? 'undefined' : typeof fn }
      const results: { message?: string; error?: string }[] = []
      for (const thunk of thunks) {
        try {
          const message = await (checker as (...args: unknown[]) => unknown)(fn, ...thunk())
          results.push(
            message === undefined || message === null
              ? {}
              : { message: typeof message === 'string' ? message : format(message) },
          )
        } catch (error) {
          if (expired) throw error
          results.push({ error: errorText(error) })
        }
      }
      return results
    }

    /** The calls to the server, and those waiting for a `respond` or `fail` action. */
    const apiCalls: ApiCall[] = []
    const held: { call: ApiCall; answer: () => void; refuse: (message?: string) => void }[] = []
    let events = 0

    /**
     * The `api` object of the code: each method calls the server's, with copies of its arguments,
     * and gives a copy of its result, so that the code can't reach the server's data.
     */
    async function createApi(server: ApiRequest) {
      const create = (await new AsyncFunction(`return (${server.source})`)()) as () => Record<
        string,
        unknown
      >
      const methods = create()
      const api: Record<string, (...args: unknown[]) => Promise<unknown>> = {}
      for (const [name, method] of Object.entries(methods)) {
        if (typeof method !== 'function') continue
        api[name] = (...args: unknown[]) =>
          new Promise((resolve, reject) => {
            const call: ApiCall = { method: name, args: clone(args) as unknown[], sent: ++events }
            apiCalls.push(call)
            const shown = `api.${name}(${args.map((arg) => format(arg, true)).join(', ')})`
            const log = (text: string) => {
              if (!request.preview) return
              print(`${shown} → ${text.length > 80 ? `${text.slice(0, 79)}…` : text}`)
            }
            const copied = structuredClone(args)
            const answer = () => {
              call.answered = ++events
              Promise.resolve()
                .then(() => (method as (...args: unknown[]) => unknown)(...copied))
                .then(
                  (value) => {
                    log(format(value, true))
                    resolve(structuredClone(value))
                  },
                  (error: unknown) => {
                    log(errorText(error))
                    reject(error instanceof Error ? error : new Error(String(error)))
                  },
                )
            }
            const refuse = (message = 'Le serveur a refusé la requête') => {
              call.answered = ++events
              call.failed = true
              log(`Error: ${message}`)
              reject(new Error(message))
            }
            if (server.hold) held.push({ call, answer, refuse })
            else scope.setTimeout(answer, server.delay)
          })
      }
      return api
    }

    /** Answers or refuses the held calls, those of one method if given, in the order they were made. */
    function release(action: Extract<Action, { type: 'respond' | 'fail' }>) {
      const released = held.filter(
        ({ call }) => action.method === undefined || call.method === action.method,
      )
      for (const item of released) held.splice(held.indexOf(item), 1)
      for (const item of released) {
        if (action.type === 'respond') item.answer()
        else item.refuse(action.message)
      }
    }

    const isVisible = (element: Element) => {
      const view = element.ownerDocument.defaultView
      for (let node: Element | null = element; node; node = node.parentElement) {
        if (node.hasAttribute('hidden') || view?.getComputedStyle(node).display === 'none')
          return false
      }
      return true
    }
    const describeElement = (element: Element): PageElement => ({
      visible: isVisible(element),
      text: element.textContent,
      html: element.outerHTML,
      attributes: Object.fromEntries(
        Array.from(element.attributes, (attribute) => [attribute.name, attribute.value]),
      ),
    })
    const query = () =>
      request.query && global.document
        ? Array.from(global.document.querySelectorAll(request.query), describeElement)
        : []

    // Each change of the page: settling waits for them to stop, and a check of every state records them.
    let history: PageElement[][] | undefined
    const record = () => {
      if (!history) return
      let state: PageElement[]
      try {
        state = query()
      } catch {
        // An invalid selector: the last query reports it.
        return
      }
      const key = (elements: PageElement[]) =>
        elements.map((element) => `${element.visible}${element.html}`).join('\n')
      const last = history.at(-1)
      if (!last || key(last) !== key(state)) history.push(state)
    }
    let changed = 0
    const View = global.document?.defaultView
    const observer =
      View && (request.api?.hold || request.history)
        ? new View.MutationObserver(() => {
            changed = Date.now()
            record()
          })
        : undefined
    observer?.observe(global.document!.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
    if (request.history && !request.actions?.some((action) => action.type === 'watch')) {
      history = []
    }

    /** Where the root component goes: after the page's own HTML. */
    const root = () => {
      const element = global.document!.createElement('div')
      global.document!.body.append(element)
      return element
    }
    // A macrotask: frameworks apply updates in microtasks, React's scheduler in a message.
    const tick = (milliseconds = 0) =>
      new Promise<void>((resolve) => global.setTimeout(resolve, milliseconds))
    /**
     * Waits for the page to settle: a macrotask, or, while calls are held,
     * until the page stays unchanged for `QUIET` milliseconds,
     * as React waits up to 300 ms before it replaces a fallback.
     */
    const settle = async () => {
      if (!request.api?.hold) return tick()
      const start = Date.now()
      changed = start
      while (Date.now() - changed < QUIET && Date.now() - start < MAX_SETTLE) await tick(25)
    }

    /** Clicks or types as a user does: React only sees a value set through the element's own setter. */
    function act(action: Extract<Action, { type: 'click' | 'type' }>) {
      const element = global.document?.querySelector(action.selector)
      if (!element) throw new Error(`aucun élément ne correspond à « ${action.selector} »`)
      const view = element.ownerDocument.defaultView
      if (!view) return
      if (action.type === 'click') {
        element.dispatchEvent(new view.MouseEvent('click', { bubbles: true, cancelable: true }))
        return
      }
      let prototype = Object.getPrototypeOf(element) as object | null
      while (prototype && !Object.getOwnPropertyDescriptor(prototype, 'value')) {
        prototype = Object.getPrototypeOf(prototype) as object | null
      }
      const descriptor = prototype ? Object.getOwnPropertyDescriptor(prototype, 'value') : undefined
      if (!descriptor?.set) throw new Error(`« ${action.selector} » n'est pas un champ où écrire`)
      descriptor.set.call(element, action.text)
      element.dispatchEvent(new view.Event('input', { bubbles: true }))
      element.dispatchEvent(new view.Event('change', { bubbles: true }))
    }

    const output: Message & { status: 'done' } = { id, status: 'done' }
    const timer = { current: undefined as ReturnType<typeof setTimeout> | undefined }
    try {
      let modules: unknown[] = []
      if (request.imports.length > 0) {
        post({ id, status: 'importing' })
        modules = await Promise.all(
          request.imports.map(async (url) => {
            if (url === API_MODULE) {
              if (!request.api)
                throw new Error("cet exercice n'a pas de serveur à importer de ./api")
              return { api: await createApi(request.api) }
            }
            return load(url).catch((error: unknown) => {
              throw new Error(`le module ${url} ne peut pas être chargé (${errorText(error)})`)
            })
          }),
        )
      }
      const fn = new AsyncFunction(...PARAMETERS, `${request.code}\n//# sourceURL=${FILE}`)
      await headerLines()
      post({ id, status: 'executing' })
      deadline = Date.now() + request.timeout
      fail = report
      timer.current = global.setTimeout(() => {
        expired = true
        check()
      }, request.timeout)
      let value: unknown
      fn(
        console,
        prompt,
        print,
        scope.setTimeout,
        scope.clearTimeout,
        scope.setInterval,
        scope.clearInterval,
        global.window,
        global.document,
        guard,
        modules,
        calls,
        checkCalls,
        root,
        report,
      ).then((result) => {
        value = result
        returned = true
        check()
      }, report)
      await over
      if (expired) throw timeoutError
      if (failure) throw failure.error
      output.result = value === undefined ? '' : format(value)
      if (request.test) output.value = clone(value)
      if (request.actions || request.query) await settle()
      for (const action of request.actions ?? []) {
        if (action.type === 'watch') {
          history = [query()]
          continue
        }
        if (action.type === 'respond' || action.type === 'fail') release(action)
        else act(action)
        await settle()
        // Set by handlers during the action, which TypeScript can't see.
        const failed = failure as { error: unknown } | undefined
        if (failed) throw failed.error
      }
    } catch (error) {
      output.error =
        error === timeoutError ? request.timeoutError : await describe(error, request.source)
    } finally {
      global.clearTimeout(timer.current)
      const live = request.preview && !expired
      if (live) {
        output.live = true
        // Rerenders and handlers run the checked code long after the run's own time is up.
        deadline = Infinity
      } else {
        fail = undefined
        for (const timeout of timeouts) global.clearTimeout(timeout)
        for (const interval of intervals) global.clearInterval(interval)
        // React waits for every async action before it ends any, the page's own included:
        // a call held forever would keep the next run's optimistic updates on screen, where runs share React, as in tests.
        for (const item of held.splice(0)) item.refuse()
      }
      observer?.disconnect()
      output.stdout = stdout
      if (request.query && global.document) {
        try {
          output.elements = query()
          if (history) {
            record()
            output.history = history
          }
        } catch (error) {
          output.error ??= errorText(error)
        }
      }
      if (request.api && request.test) output.calls = apiCalls
      post(output)
      if (live) {
        // One message for all a render prints.
        let scheduled = false
        update = () => {
          if (scheduled) return
          scheduled = true
          global.setTimeout(() => {
            scheduled = false
            post({ ...output, stdout })
          }, 0)
        }
        late = (error) => {
          void describe(error, request.source).then((text) => {
            output.error ??= text
            update?.()
          })
        }
      }
    }
  }

  /** In an iframe: runs what the page sends, and tells it when the frame is ready and how tall it is. */
  function listen(parentOrigin: string) {
    const window = global as Global & Window
    const post = (message: Message) => {
      try {
        window.parent.postMessage(message, parentOrigin)
      } catch {
        window.parent.postMessage({ ...message, value: undefined }, parentOrigin)
      }
    }
    // The page sends its requests through this channel, whose port only it receives.
    const requests = new MessageChannel()
    requests.port1.onmessage = (event: MessageEvent<Request>) => void run(event.data, post)
    window.addEventListener('unhandledrejection', (event) => {
      fail?.(event.reason)
    })
    // An error in an event handler reaches no caller: the browser reports it here.
    window.addEventListener('error', (event) => {
      fail?.(event.error)
    })
    const document = window.document
    const size = () => {
      post({
        status: 'size',
        height: document.documentElement.scrollHeight,
        empty: document.body.childElementCount === 0,
      })
    }
    const ready = () => {
      window.parent.postMessage({ status: 'ready' } satisfies Message, parentOrigin, [
        requests.port2,
      ])
      new ResizeObserver(size).observe(document.body)
      new MutationObserver(size).observe(document.body, { childList: true })
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready)
    else ready()
  }

  return { run, format, clone, listen }
}
