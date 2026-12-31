import * as components from '@learning/components'
import {
  AnnotationsContext,
  Deck,
  ErrorFallback,
  Formula,
  Highlight,
  KEYBOARD_OPEN,
  PageRecorder,
  Steps,
} from '@learning/components'
import * as core from '@learning/core'
import { AnswerStorage, createStoreContext, type AnswerStore } from '@learning/core'
import * as mdx from '@learning/mdx'
import { MDXProvider } from '@learning/mdx'
import * as web from '@solidjs/web'
import { configureServerFunctionsClient } from '@solidjs/web/server-functions'
import 'client-only'
import * as solid from 'solid-js'
import { createSignal, Errored, Loading, onSettled, Show, type Component } from 'solid-js'
import * as valibot from 'valibot'
import { allowed } from './components'
import * as globals from './globals'
import type { FunctionBody } from './module'
import {
  listHeaders,
  type FromFrame,
  type ServerAnswer,
  type ServerCall,
  type ToFrame,
} from './protocol'

/** The modules a page has without loading them: those the compilers' code imports, a step's schemas included, and the platform's. */
const modules: Record<string, unknown> = {
  '@solidjs/web': web,
  valibot,
  '@learning/mdx': mdx,
  'solid-js': solid,
  '@learning/core': core,
  '@learning/components': components,
}

/**
 * What the pipeline makes of formulas, code blocks, steps and decks, which the frame has of its own:
 * code blocks only show their code.
 */
const shownCode: mdx.Components = {
  Formula,
  Highlight,
  Steps,
  Deck,
  Code: (props: { lang?: string; children?: string; code?: string }) => (
    <Highlight lang={props.lang} code={props.children ?? props.code ?? ''} />
  ),
  Playground: (props: { code: string }) => <Highlight lang="jsx" code={props.code} />,
}

/** The answers of the page, kept in memory from those the page around the frame saved, each change sent to it. */
export function createStore(answers: Record<string, string>, send: (message: FromFrame) => void) {
  const items = new Map(Object.entries(answers))
  const store: AnswerStore = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
      send({ type: 'save', key, value })
    },
    keys: () => [...items.keys()],
  }
  return store
}

/**
 * MathLive's keyboard, in the frame itself.
 * In a frame, MathLive talks to the top window's keyboard through a proxy, which it makes as soon as
 * `mathVirtualKeyboard` is read, and which addresses the top window with the frame's own origin:
 * the sandbox makes it opaque, so `postMessage` throws, and the fields never take the focus.
 * This placeholder, set before MathLive loads (lazily, `MathField`), keeps it from making the proxy;
 * `initVirtualKeyboardInCurrentBrowsingContext` then puts the keyboard in its place.
 */
Object.defineProperty(window, 'mathVirtualKeyboard', {
  configurable: true,
  writable: true,
  value: undefined,
})
let keyboard: Promise<void> | undefined
const mountKeyboard = () =>
  (keyboard ??= import('mathlive').then((mathlive) =>
    mathlive.initVirtualKeyboardInCurrentBrowsingContext(),
  ))

/**
 * Runs a compiled page with its `.step` files' modules, by the name it imports them under (`./Factor.step`):
 * its imports and the components its code names are loaded first,
 * so that it meets them as they are, a step as a step, rather than as a component that loads.
 * A file runs once the page or another file first imports it, and once only.
 */
export async function runPage(page: FunctionBody, files: Record<string, FunctionBody> = {}) {
  const loaded = new Map<string, unknown>()
  const names = Object.keys(allowed).filter(
    (name) => !name.includes('.') && new RegExp(`\\b${name}\\b`).test(page.body),
  )
  await Promise.all(names.map(async (name) => loaded.set(name, await allowed[name]!.load())))
  const imports = [page, ...Object.values(files)].flatMap((module) => module.imports)
  const imported: Record<string, Record<string, unknown>> = {}
  for (const [name, entry] of Object.entries(allowed)) {
    if (name.includes('.') || !imports.includes(entry.module)) continue
    imported[entry.module] ??= {}
    imported[entry.module]![entry.export] = await entry.load()
  }
  const unknown = imports.find(
    (module) => !(module in modules) && !(module in imported) && !Object.hasOwn(files, module),
  )
  if (unknown) throw new Error(`Le module ${unknown} n'est pas disponible dans le bac à sable.`)

  const ran = new Map<string, Record<string, unknown>>()
  const running = new Set<string>()
  const load = (module: string): unknown => {
    if (!Object.hasOwn(files, module)) return modules[module] ?? imported[module]
    const done = ran.get(module)
    if (done) return done
    if (running.has(module))
      throw new Error(
        `${module.slice(2)} s'importe lui-même, par les fichiers qu'il importe\u00a0: mettez ce qu'ils partagent dans un fichier qu'aucun d'eux n'importe.`,
      )
    running.add(module)
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- A file of the page, which runs here only: the frame is sandboxed.
    const run = new Function('__import', files[module]!.body) as (
      load: (module: string) => unknown,
    ) => Record<string, unknown>
    const exports = run(load)
    running.delete(module)
    ran.set(module, exports)
    return exports
  }

  const given: Record<string, unknown> = { ...globals }
  for (const [name, entry] of Object.entries(allowed)) {
    if (!name.includes('.')) given[name] = loaded.get(name) ?? entry.component
  }
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- The page's code, which runs here only: the frame is sandboxed.
  const run = new Function('__import', ...Object.keys(given), page.body) as (
    ...args: unknown[]
  ) => Record<string, unknown>
  const exports = run(load, ...Object.values(given))
  const provided = Object.fromEntries(
    Object.keys(allowed)
      .filter((name) => !name.includes('.'))
      .map((name) => [name, given[name]]),
  ) as mdx.Components
  return { Page: exports.default as Component, components: { ...provided, ...shownCode } }
}

/**
 * The page where the playground runs what a visitor writes, at `/playground/frame`, in an iframe of the playground:
 * the server sends it sandboxed (`apps/ecam/csp.ts`), its origin opaque,
 * so that the page's code reaches neither the site's cookies nor its storage, nor the page around it.
 * It takes what to run from that page, through the port it gives it, and sends it the answers to save,
 * its height, and the requests to the site's server functions, which that page sends without cookies.
 */
export default function Frame() {
  const [shownPage, setShownPage] = createSignal<
    | { Page: Component; components: mdx.Components; store: AnswerStore; url: string; run: number }
    | { error: string }
    | null
  >(null, { name: 'playground-frame-page' })
  let send: (message: FromFrame) => void = () => undefined

  onSettled(() => {
    const channel = new MessageChannel()
    const port = channel.port1
    send = (message) => port.postMessage(message)
    const calls = new Map<number, (answer: ServerAnswer | { error: string }) => void>()
    let nextCall = 0
    let grows = false

    configureServerFunctionsClient({
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init)
        const call: ServerCall = {
          url: new URL(request.url).pathname + new URL(request.url).search,
          method: request.method,
          headers: listHeaders(request.headers),
          body: request.method === 'GET' ? undefined : await request.arrayBuffer(),
        }
        const id = nextCall++
        const answer = await new Promise<ServerAnswer | { error: string }>((resolve) => {
          calls.set(id, resolve)
          send({ type: 'call', id, call })
        })
        if ('error' in answer) throw new Error(answer.error)
        return new Response(answer.body, { status: answer.status, headers: answer.headers })
      },
    })

    port.onmessage = (event: MessageEvent<ToFrame>) => {
      const message = event.data
      if (message.type === 'answer') {
        calls.get(message.id)?.(message.answer)
        calls.delete(message.id)
        return
      }
      if (message.type === 'scroll') {
        document.querySelectorAll('h1, h2, h3')[message.heading]?.scrollIntoView({ block: 'start' })
        return
      }
      if (message.type === 'below') {
        document.documentElement.style.setProperty('--below-window', `${message.height}px`)
        grows = message.grow
        return
      }
      Promise.all([runPage(message.page, message.files), mountKeyboard()]).then(
        ([{ Page, components }]) =>
          setShownPage({
            Page,
            components,
            store: createStore(message.answers, send),
            url: message.url,
            run: message.id,
          }),
        (error: unknown) => {
          const text = error instanceof Error ? error.message : String(error)
          setShownPage({ error: text })
          send({ type: 'error', message: text })
        },
      )
    }

    // What a block of the page starts on in its source (`sourceLines`), unless the click is the student's, in a field.
    const showSource = (event: MouseEvent) => {
      const target = event.target as Element | null
      if (target?.closest('input, textarea, select, button, a, math-field, [contenteditable]'))
        return
      const line = Number(target?.closest('[data-line]')?.getAttribute('data-line'))
      if (line) send({ type: 'source', line })
    }
    document.addEventListener('dblclick', showSource)
    // A frame as tall as its page has nothing to scroll, and can't scroll the page around it reliably: it asks for it.
    const showField = (event: Event) => {
      if (!grows) return
      event.preventDefault()
      send({
        type: 'keyboard',
        height: window.mathVirtualKeyboard.boundingRect.height,
        fieldBottom: (event.target as Element).getBoundingClientRect().bottom,
      })
    }
    document.addEventListener(KEYBOARD_OPEN, showField)
    const observer = new ResizeObserver(() =>
      // The body's own height, which also shrinks: the document's is never less than the frame's.
      send({ type: 'size', height: document.body.offsetHeight }),
    )
    // With its padding, by which the keyboard makes room for itself.
    observer.observe(document.body, { box: 'border-box' })
    // The page around it can't name the frame's origin, opaque: the frame names the page's, which serves it.
    window.parent.postMessage({ type: 'ready' }, new URL(location.href).origin, [channel.port2])
    return () => {
      document.removeEventListener('dblclick', showSource)
      document.removeEventListener(KEYBOARD_OPEN, showField)
      observer.disconnect()
      port.close()
    }
  })

  return (
    <div class="prose max-w-none px-4 py-6 sm:px-8">
      <Show when={shownPage()} keyed>
        {(shown) =>
          'error' in shown ? (
            <p role="alert" class="text-red-800">
              {shown.error}
            </p>
          ) : (
            <ShownPage
              {...shown}
              onError={(message) => send({ type: 'error', message })}
              onShown={() => send({ type: 'shown', id: shown.run })}
            />
          )
        }
      </Show>
    </div>
  )
}

/** Calls `then` once what is beside it, under the same `Loading`, has settled. */
function Settled(props: { then: () => void }) {
  onSettled(() => props.then())
  return null
}

/**
 * A compiled page as the frame shows it, its answers kept in `store` under `url`:
 * what its code throws as it shows is shown in its place, and handed to `onError`.
 */
export function ShownPage(props: {
  Page: Component
  components: mdx.Components
  store: AnswerStore
  url: string
  run: number
  onError?: (message: string) => void
  /** Once the page has shown, what it waits for loaded. */
  onShown?: () => void
}) {
  return (
    <AnswerStorage
      value={{
        context: createStoreContext(props.store, `playground-${props.run}`),
        url: props.url,
      }}
    >
      {/* Drawing on a deck saves strokes on the server. */}
      <AnnotationsContext value={null}>
        {/* Its exercises are no page's of the site's (`pages.json`). */}
        <PageRecorder value={null}>
          <MDXProvider components={props.components}>
            <Errored
              fallback={(error, reset) => {
                const thrown = error()
                props.onError?.(thrown instanceof Error ? thrown.message : String(thrown))
                return <ErrorFallback error={thrown} reset={reset} />
              }}
            >
              <Loading>
                <props.Page />
                <Settled then={() => props.onShown?.()} />
              </Loading>
            </Errored>
          </MDXProvider>
        </PageRecorder>
      </AnnotationsContext>
    </AnswerStorage>
  )
}
