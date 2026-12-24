import { cn } from '@learning/components'
import type { AnswerStore } from '@learning/core'
import { createEffect, createMemo, createSignal, For, onSettled, Show, untrack } from 'solid-js'
import { checkPage } from './check'
import { PageSpinner } from './Loading'
import type { FunctionBody } from './module'
import { compilePage } from './parse.remote'
import {
  FRAME_PATH,
  listHeaders,
  SERVER_FUNCTIONS,
  type FromFrame,
  type ServerAnswer,
  type ServerCall,
  type ToFrame,
} from './protocol'
import { wholeFirstLine, type Compiled, type Issue, type Node } from './tree'

/** How long the page waits once its source stops changing before compiling it again, in milliseconds. */
const DELAY = 300

const failure = (error: unknown): Compiled => ({
  nodes: null,
  page: null,
  issues: [
    {
      message: `Le serveur n'a pas pu lire la page\u00a0: ${error instanceof Error ? error.message : String(error)}`,
      position: wholeFirstLine,
      severity: 'error',
    },
  ],
})

/** A page's source as the playground reads it, a moment after each change: what it runs, and what is wrong in it. */
export type PageReading = {
  /** Whether the page has been read once. */
  ready: () => boolean
  /** The code of the last source that compiled, the same object until the code changes. */
  page: () => FunctionBody | undefined
  /** The tree of the last source that could be read. */
  nodes: () => readonly Node[]
  issues: () => Issue[]
}

/**
 * Compiles a page's source on the server, again a moment after it stops changing,
 * and checks what the compiler doesn't (`check.ts`).
 * The editor underlines its issues, and the preview runs its code.
 */
export function readPage(source: () => string): PageReading {
  // The first source is read at once; the effect below follows the next ones.
  const [settled, setSettled] = createSignal(untrack(source), { name: 'playground-settled-source' })
  createEffect(source, (next) => {
    const timer = setTimeout(() => setSettled(next), DELAY)
    return () => clearTimeout(timer)
  })

  const [compiled, setCompiled] = createSignal<Compiled | undefined>(undefined, {
    name: 'playground-compiled',
  })
  createEffect(settled, (text) => {
    let current = true
    compilePage(text).then(
      (result) => {
        if (current) setCompiled(result)
      },
      (error: unknown) => {
        if (current) setCompiled(failure(error))
      },
    )
    return () => {
      current = false
    }
  })

  const page = createMemo(
    (previous: FunctionBody | undefined) => {
      const next = compiled()?.page
      return next && next.body !== previous?.body ? next : previous
    },
    { name: 'playground-page' },
  )
  const nodes = createMemo((previous: Node[] | undefined) => compiled()?.nodes ?? previous, {
    name: 'playground-nodes',
  })
  const issues = createMemo(
    () => {
      const read = compiled()
      if (!read) return []
      return [...read.issues, ...(read.nodes ? checkPage(read.nodes) : [])]
    },
    { name: 'playground-issues' },
  )
  return { ready: () => compiled() !== undefined, page, nodes: () => nodes() ?? [], issues }
}

/** Answers kept in a map, until the page is left: those of the documentation's examples. */
export function createMemoryStore(): AnswerStore {
  const items = new Map<string, string>()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    keys: () => [...items.keys()],
  }
}

/** Answers kept in the browser's `localStorage`: those of the playground's pages. */
export const browserStore: AnswerStore = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  keys: () => Object.keys(localStorage),
}

/**
 * Sends one of the frame's requests to the site's server functions, without cookies:
 * the server answers the page's code as it would anyone who isn't signed in.
 */
async function sendCall(call: ServerCall): Promise<ServerAnswer | { error: string }> {
  const url = new URL(call.url, location.origin)
  if (url.origin !== location.origin || !url.pathname.startsWith(SERVER_FUNCTIONS))
    return { error: `Le bac à sable n'envoie rien à ${call.url}.` }
  try {
    const response = await fetch(url, {
      method: call.method,
      headers: call.headers,
      body: call.body,
      credentials: 'omit',
    })
    return {
      status: response.status,
      headers: listHeaders(response.headers),
      body: await response.arrayBuffer(),
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * A page of the playground, running in a frame of its own (`Frame.tsx`):
 * the last page that compiled stays until the next one does, with what is wrong above it.
 * Its exercises keep their answers in `store`, under `url`; the frame's code reaches nothing else.
 * It fills the box it is in, or grows with the page (`grow`), as an example of the documentation does.
 */
export function PagePreview(props: {
  page: PageReading
  store: AnswerStore
  url: string
  grow?: boolean
  class?: string
}) {
  let frame!: HTMLIFrameElement
  const [port, setPort] = createSignal<MessagePort | undefined>(undefined, {
    name: 'playground-frame-port',
  })
  const [height, setHeight] = createSignal(0, { name: 'playground-frame-height' })
  // The frame shows the last page that ran until the next one has: a spinner covers it only before the first.
  const [shown, setShown] = createSignal(false, { name: 'playground-frame-shown' })
  const errors = createMemo(
    () => props.page.issues().filter((issue) => issue.severity === 'error'),
    { name: 'playground-errors' },
  )

  onSettled(() => {
    const listen = (event: MessageEvent<{ type?: string }>) => {
      // The sandbox gives the frame an opaque origin, which its messages carry as "null".
      if (event.source !== frame.contentWindow || event.origin !== 'null') return
      if (event.data.type !== 'ready' || !event.ports[0]) return
      const opened = event.ports[0]
      opened.onmessage = (message: MessageEvent<FromFrame>) => {
        const data = message.data
        if (data.type === 'size') setHeight(data.height)
        else if (data.type === 'shown' || data.type === 'error') setShown(true)
        // Only under the page's address: the frame's code could name the key of another page's answers, or of the pages.
        else if (data.type === 'save' && data.key.startsWith(`${props.url}:`))
          props.store.setItem(data.key, data.value)
        else if (data.type === 'call') {
          void sendCall(data.call).then((answer) => {
            const reply: ToFrame = { type: 'answer', id: data.id, answer }
            opened.postMessage(reply, 'body' in answer ? [answer.body] : [])
          })
        }
      }
      setPort(opened)
    }
    window.addEventListener('message', listen)
    return () => {
      window.removeEventListener('message', listen)
      port()?.close()
    }
  })

  createEffect(
    () => [port(), props.page.page()] as const,
    ([opened, page]) => {
      if (!opened || !page) return
      const prefix = `${props.url}:`
      const answers = Object.fromEntries(
        props.store
          .keys()
          .filter((key) => key.startsWith(prefix))
          .map((key) => [key, props.store.getItem(key) ?? '']),
      )
      const message: ToFrame = { type: 'run', page, url: props.url, answers }
      opened.postMessage(message)
    },
  )

  return (
    <div class={cn('flex min-h-0 flex-col', props.class)}>
      <Show when={errors().length > 0}>
        <ul
          role="alert"
          class="mx-4 mt-4 space-y-1 rounded-lg bg-red-50 p-3 text-sm text-red-800 shadow-sm ring-1 ring-red-200"
        >
          {/* Read anew at each edit: the same message at the same place is the same row. */}
          <For each={errors()} keyed={(issue) => `${issue.position.line}:${issue.message}`}>
            {(issue) => (
              <li>
                Ligne {issue().position.line}
                {'\u00a0'}: {issue().message}
              </li>
            )}
          </For>
        </ul>
      </Show>
      <div class={cn('relative', !props.grow && 'flex min-h-0 flex-1 flex-col')}>
        <iframe
          ref={frame}
          src={FRAME_PATH}
          title="Aperçu de la page"
          sandbox="allow-scripts allow-forms"
          class={cn('w-full border-0', props.grow ? 'min-h-24' : 'min-h-0 flex-1')}
          style={props.grow ? { height: `${height()}px` } : undefined}
        />
        {/* A page whose source doesn't compile shows no page, but what is wrong above. */}
        <Show when={!shown() && !(props.page.ready() && !props.page.page())}>
          <PageSpinner label="Préparation de la page…" class="absolute inset-0 bg-slate-50" />
        </Show>
      </div>
    </div>
  )
}
