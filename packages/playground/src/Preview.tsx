import { AnnotationsContext, Boundary, cn, PageRecorder } from '@learning/components'
import { AnswerStorage } from '@learning/core'
import { createEffect, createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { checkPage, checkProps } from './check'
import { parsePage } from './parse.remote'
import { createRenderer } from './Render'
import { wholeFirstLine, type Issue, type Node, type Parsed } from './tree'

/** How long the page waits once its source stops changing before reading it again, in milliseconds. */
const DELAY = 300

/** A node without its place in the source: moved by an edit above it, it is the same node. */
function withoutPosition(node: Node): Node {
  if (node.type === 'text') return node
  const { position: _, ...rest } = node
  if (rest.type === 'element' || rest.type === 'component') {
    return { ...rest, children: rest.children.map(withoutPosition) }
  }
  return rest
}

/**
 * The page's nodes, the same objects as before for those whose content hasn't changed,
 * so that what they show, such as an exercise being answered, stays as it is while the rest is edited.
 */
function createStableNodes(nodes: () => readonly Node[]) {
  let kept = new Map<string, Node>()
  return createMemo(
    () => {
      const seen = new Map<string, number>()
      const next = new Map<string, Node>()
      const stable = nodes()
        .filter((node) => node.type !== 'text' || node.value.trim() !== '')
        .map((node) => {
          const bare = withoutPosition(node)
          const json = JSON.stringify(bare)
          const count = seen.get(json) ?? 0
          seen.set(json, count + 1)
          const key = `${count}:${json}`
          const same = kept.get(key) ?? bare
          next.set(key, same)
          return same
        })
      kept = next
      return stable
    },
    { name: 'playground-stable-nodes' },
  )
}

const failure = (error: unknown): Parsed => ({
  nodes: null,
  issues: [
    {
      message: `Le serveur n'a pas pu lire la page\u00a0: ${error instanceof Error ? error.message : String(error)}`,
      position: wholeFirstLine,
      severity: 'error',
    },
  ],
})

/** A page's source as the playground reads it, a moment after each change: what it shows, and what is wrong in it. */
export type PageReading = {
  /** Whether the page has been read once. */
  ready: () => boolean
  /** The nodes of the last source that could be read, the same objects for those that didn't change. */
  nodes: () => readonly Node[]
  issues: () => Issue[]
}

/**
 * Reads a page's source with the server's parser, again a moment after it stops changing,
 * and checks what it holds against what the playground allows (`check.ts`).
 * The editor underlines its issues, and the preview shows its nodes.
 */
export function readPage(source: () => string): PageReading {
  // The first source is read at once; the effect below follows the next ones.
  const [settled, setSettled] = createSignal(untrack(source), { name: 'playground-settled-source' })
  createEffect(source, (next) => {
    const timer = setTimeout(() => setSettled(next), DELAY)
    return () => clearTimeout(timer)
  })

  const [parsed, setParsed] = createSignal<Parsed | undefined>(undefined, {
    name: 'playground-parsed',
  })
  createEffect(settled, (text) => {
    let current = true
    parsePage(text).then(
      (result) => {
        if (current) setParsed(result)
      },
      (error: unknown) => {
        if (current) setParsed(failure(error))
      },
    )
    return () => {
      current = false
    }
  })

  const lastNodes = createMemo((previous: Node[] | undefined) => parsed()?.nodes ?? previous, {
    name: 'playground-last-nodes',
  })
  const nodes = createStableNodes(() => lastNodes() ?? [])

  // Which props a component takes is known once it has loaded.
  const [propIssues, setPropIssues] = createSignal<Issue[]>([], { name: 'playground-prop-issues' })
  createEffect(
    () => parsed()?.nodes,
    (read) => {
      let current = true
      if (read) {
        void checkProps(read).then((found) => {
          if (current) setPropIssues(found)
        })
      }
      return () => {
        current = false
      }
    },
  )
  const issues = createMemo(
    () => {
      const page = parsed()
      if (!page) return []
      return [...page.issues, ...(page.nodes ? checkPage(page.nodes) : []), ...propIssues()]
    },
    { name: 'playground-issues' },
  )
  return { ready: () => parsed() !== undefined, nodes, issues }
}

/**
 * A page of the playground as its source describes it:
 * the last page that could be read stays until the next one can, with what is wrong above it.
 * Its exercises keep their answers where `storage` says, and nothing reaches the server but the CAS and the parser.
 */
export function PagePreview(props: { page: PageReading; storage: AnswerStorage; class?: string }) {
  const errors = createMemo(
    () => props.page.issues().filter((issue) => issue.severity === 'error'),
    { name: 'playground-errors' },
  )
  const renderNode = createRenderer()
  return (
    <AnswerStorage value={props.storage}>
      {/* Drawing on a deck saves strokes on the server. */}
      <AnnotationsContext value={null}>
        {/* Its exercises are no page's of the site's (`pages.json`), even in the documentation. */}
        <PageRecorder value={null}>
          <div class={cn('prose max-w-none', props.class)}>
            <Show when={errors().length > 0}>
              <ul
                role="alert"
                class="not-prose sticky top-0 z-10 mb-4 space-y-1 rounded-lg bg-red-50 p-3 text-sm text-red-800 shadow-sm ring-1 ring-red-200"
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
            <Show
              when={props.page.ready()}
              fallback={<p class="text-slate-500">Lecture de la page…</p>}
            >
              <For each={props.page.nodes()}>
                {(node) => <Boundary>{renderNode(node)}</Boundary>}
              </For>
            </Show>
          </div>
        </PageRecorder>
      </AnnotationsContext>
    </AnswerStorage>
  )
}
