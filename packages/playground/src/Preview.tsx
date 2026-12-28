import { cn, Spinner } from '@learning/components'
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
import { wholeFirstLine, type Compiled, type Issue, type Node, type StepCode } from './tree'

/** How long the page waits once its source stops changing before compiling it again, in milliseconds. */
const DELAY = 300
/** How long the preview may lag behind its source before it says so, in milliseconds. */
const LATE = 300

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
  /** Whether the source, since it last stopped changing, waits to be read by the server. */
  reading: () => boolean
  /** The code of the last source that compiled, the same object until the code changes. */
  page: () => FunctionBody | undefined
  /** The tree of the last source that could be read. */
  nodes: () => readonly Node[]
  issues: () => Issue[]
  /** For a `.step` file, the TypeScript of the last source that compiled, with that source. */
  step: () => (StepCode & { source: string }) | undefined
}

/**
 * Compiles a page's source on the server, again a moment after it stops changing,
 * and checks what the compiler doesn't (`check.ts`): with `compile`, a source of another language, such as a `.step` file.
 * The editor underlines its issues, and the preview runs its code.
 */
export function readPage(
  source: () => string,
  compile: (source: string) => Promise<Compiled> = compilePage,
): PageReading {
  // The first source is read at once; the effect below follows the next ones.
  const [settled, setSettled] = createSignal(untrack(source), { name: 'playground-settled-source' })
  createEffect(source, (next) => {
    const timer = setTimeout(() => setSettled(next), DELAY)
    return () => clearTimeout(timer)
  })

  const [compiled, setCompiled] = createSignal<Compiled | undefined>(undefined, {
    name: 'playground-compiled',
  })
  const [read, setRead] = createSignal<string | undefined>(undefined, {
    name: 'playground-read-source',
  })
  createEffect(settled, (text) => {
    let current = true
    compile(text).then(
      (result) => {
        if (!current) return
        setCompiled(result)
        setRead(text)
      },
      (error: unknown) => {
        if (!current) return
        setCompiled(failure(error))
        setRead(text)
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
  const step = createMemo(
    (previous: (StepCode & { source: string }) | undefined) => {
      const next = compiled()?.step
      const source = read()
      return next && source !== undefined ? { ...next, source } : previous
    },
    { name: 'playground-step-code' },
  )
  return {
    ready: () => compiled() !== undefined,
    step,
    reading: () => read() !== settled(),
    page,
    nodes: () => nodes() ?? [],
    issues,
  }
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
  /** The heading to show, by its place among those of levels 1 to 3, as the editor follows it. */
  heading?: number | undefined
  /** A double click on the page, at what starts on this line of its source, counted from 1. */
  onSource?: (line: number) => void
}) {
  let frame!: HTMLIFrameElement
  const [port, setPort] = createSignal<MessagePort | undefined>(undefined, {
    name: 'playground-frame-port',
  })
  const [height, setHeight] = createSignal(0, { name: 'playground-frame-height' })
  // The frame shows the last page that ran until the next one has: a spinner covers it only before the first,
  // and a label says when it is behind its source.
  // The effect that sends a run numbers it, and the label reads the number: a plain count, and a signal of it.
  let runs = 0
  const [sent, setSent] = createSignal(0, { name: 'playground-run-sent' })
  const [shownRun, setShownRun] = createSignal(0, { name: 'playground-run-shown' })
  const shown = () => shownRun() > 0
  const behind = createMemo(() => props.page.reading() || shownRun() < sent(), {
    name: 'playground-behind',
  })
  // Only past a moment: a page that keeps up shows no label.
  // Each wait is an object of its own, which the timer marks late: the label shows while it is the current one.
  const wait = createMemo(() => (behind() ? {} : undefined), { name: 'playground-wait' })
  const [lateWait, setLateWait] = createSignal<object | undefined>(undefined, {
    name: 'playground-late-wait',
  })
  const late = () => wait() !== undefined && lateWait() === wait()
  createEffect(wait, (current) => {
    if (!current) return
    const timer = setTimeout(() => setLateWait(current), LATE)
    return () => clearTimeout(timer)
  })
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
        else if (data.type === 'shown') setShownRun((last) => Math.max(last, data.id))
        else if (data.type === 'source') props.onSource?.(data.line)
        // An error is what the run shows, until the next.
        else if (data.type === 'error') setShownRun(sent())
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
    () => [port(), props.heading, shown()] as const,
    ([opened, heading, ready]) => {
      if (!opened || heading === undefined || !ready) return
      const message: ToFrame = { type: 'scroll', heading }
      opened.postMessage(message)
    },
  )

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
      const id = ++runs
      setSent(id)
      const message: ToFrame = { type: 'run', id, page, url: props.url, answers }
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
        <Show when={shown() && late()}>
          <div
            role="status"
            class="absolute top-3 right-5 flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-sm text-slate-600 shadow-sm ring-1 ring-slate-300/60"
          >
            <Spinner class="size-3.5 border-2" />
            Mise à jour…
          </div>
        </Show>
        <Show when={!shown() && !(props.page.ready() && !props.page.page())}>
          <PageSpinner label="Préparation de la page…" class="absolute inset-0 bg-slate-50" />
        </Show>
      </div>
    </div>
  )
}
