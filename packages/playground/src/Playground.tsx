import { tw } from '@learning/components'
import { findHeading } from '@learning/mdx/language'
import { useLocation, useNavigate } from '@solidjs/router'
import 'client-only'
import { createEffect, createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { allowed } from './components'
import Editor, { type EditorHandle } from './Editor'
import {
  answersAddress,
  createPage,
  deleteAnswers,
  findTitle,
  readCurrent,
  readPages,
  writeCurrent,
  writePages,
  type PlaygroundPage,
} from './pages'
import { browserStore, PagePreview, readPage } from './Preview'
import { decodeSource, encodeSource } from './share'
import { markdownSnippets, templates } from './templates'

const button = tw`h-8 cursor-pointer rounded-md px-2.5 text-sm whitespace-nowrap text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-sky-50 hover:text-sky-800 disabled:cursor-default disabled:opacity-50`
const select = tw`h-8 max-w-56 cursor-pointer rounded-md bg-white px-2 text-sm text-slate-700 ring-1 ring-slate-200 hover:ring-sky-300`

/** The pages of this browser, and the one shown, kept in `localStorage` as they change. */
function createPages() {
  const stored = readPages()
  const initial = stored.length > 0 ? stored : [createPage(templates[0]!.source)]
  const [pages, setPages] = createSignal<PlaygroundPage[]>(initial, { name: 'playground-pages' })
  const first = readCurrent()
  const [currentId, setCurrentId] = createSignal(
    initial.some((page) => page.id === first) ? first! : initial[0]!.id,
    { name: 'playground-current' },
  )
  createEffect(pages, writePages)
  createEffect(currentId, writeCurrent)
  const current = createMemo(() => pages().find((page) => page.id === currentId()) ?? pages()[0]!, {
    name: 'playground-current-page',
  })
  return {
    pages,
    current,
    select: setCurrentId,
    /** Adds a page and shows it, or shows the one that already holds this source, as a link opened twice does. */
    open(source: string, reuse = false) {
      const same = reuse ? pages().find((page) => page.source === source) : undefined
      if (same) return setCurrentId(same.id)
      const page = createPage(source)
      setPages((all) => [...all, page])
      setCurrentId(page.id)
    },
    edit(source: string) {
      const id = currentId()
      setPages((all) => all.map((page) => (page.id === id ? { ...page, source } : page)))
    },
    remove() {
      const id = currentId()
      deleteAnswers(id)
      const rest = pages().filter((page) => page.id !== id)
      const next = rest.length > 0 ? rest : [createPage(templates[0]!.source)]
      setPages(next)
      setCurrentId(next[0]!.id)
    },
  }
}

/**
 * The playground: pages written in MDX, each beside what it shows, kept in this browser only.
 * A link shares a page by holding its source in its hash, which opens a copy of it.
 */
export default function Playground() {
  const playground = createPages()
  const location = useLocation()
  const navigate = useNavigate()
  const [tab, setTab] = createSignal<'code' | 'page'>('code', { name: 'playground-tab' })
  const [status, setStatus] = createSignal('', { name: 'playground-status' })
  /** Shown again to start its exercises from nothing, once its answers are deleted. */
  const [run, setRun] = createSignal(0, { name: 'playground-run' })
  let editor: EditorHandle | undefined

  // A shared page, in the address's hash, whether it is opened or pasted into the address of an open playground.
  createEffect(
    () => location.hash,
    (hash) => {
      let current = true
      if (hash) {
        void decodeSource(hash).then((source) => {
          if (!current || source === undefined) return
          playground.open(source, true)
          setStatus('Page partagée ouverte, copiée dans vos pages.')
          navigate(`${location.pathname}${location.search}`, { replace: true, scroll: false })
        })
      }
      return () => {
        current = false
      }
    },
  )

  // The line the editor shows at its top, whose heading the preview shows.
  const [topLine, setTopLine] = createSignal(0, { name: 'playground-top-line' })

  /** The page's source as a file, to start a course's page from. */
  const download = () => {
    const { source } = playground.current()
    const name = findTitle(source)
      .normalize('NFD')
      .replaceAll(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, '-')
      .replaceAll(/^-|-$/g, '')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([source], { type: 'text/markdown' }))
    link.download = `${name || 'page'}.mdx`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const share = async () => {
    const link = `${window.location.origin}${location.pathname}#${await encodeSource(playground.current().source)}`
    try {
      await navigator.clipboard.writeText(link)
      setStatus('Lien copié\u00a0: il ouvre une copie de cette page.')
    } catch {
      window.prompt('Copiez ce lien, qui ouvre une copie de cette page\u00a0:', link)
    }
  }

  const snippets = [
    ...markdownSnippets,
    ...Object.entries(allowed)
      .filter(([, entry]) => entry.snippet)
      .map(([name, entry]) => ({ name, snippet: entry.snippet })),
  ]

  return (
    <div class="flex h-[calc(100dvh-3.5rem-1px)] flex-col bg-white">
      <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2 sm:px-4">
        <select
          aria-label="Page"
          class={select}
          value={playground.current().id}
          onChange={(e) => playground.select(e.currentTarget.value)}
        >
          <For each={playground.pages()}>
            {(page) => <option value={page.id}>{findTitle(page.source)}</option>}
          </For>
        </select>
        <select
          class={select}
          aria-label="Nouvelle page"
          value=""
          onChange={(e) => {
            const template = templates[Number(e.currentTarget.value)]
            e.currentTarget.value = ''
            if (template) playground.open(template.source)
          }}
        >
          <option value="" disabled>
            Nouvelle page…
          </option>
          <For each={templates}>
            {(template, index) => <option value={index()}>{template.name}</option>}
          </For>
        </select>
        <select
          class={select}
          aria-label="Insérer"
          value=""
          onChange={(e) => {
            const chosen = snippets[Number(e.currentTarget.value)]
            e.currentTarget.value = ''
            if (chosen) {
              setTab('code')
              editor?.insert(chosen.snippet)
            }
          }}
        >
          <option value="" disabled>
            Insérer…
          </option>
          <For each={snippets}>
            {(snippet, index) => <option value={index()}>{snippet.name}</option>}
          </For>
        </select>
        <div class="ml-auto flex flex-wrap items-center gap-2">
          <span role="status" class="text-sm text-slate-500">
            {status()}
          </span>
          <button type="button" class={button} onClick={() => void share()}>
            Partager
          </button>
          <button type="button" class={button} onClick={download}>
            Télécharger
          </button>
          <button
            type="button"
            class={button}
            onClick={() => {
              deleteAnswers(playground.current().id)
              setRun((n) => n + 1)
              setStatus('Réponses effacées.')
            }}
          >
            Effacer les réponses
          </button>
          <button
            type="button"
            class={button}
            onClick={() => {
              if (
                window.confirm(
                  `Supprimer «\u00a0${findTitle(playground.current().source)}\u00a0» et ses réponses\u202f?`,
                )
              )
                playground.remove()
            }}
          >
            Supprimer
          </button>
        </div>
      </div>
      <div role="tablist" class="flex border-b border-slate-200 lg:hidden">
        <For
          each={
            [
              ['code', 'Code'],
              ['page', 'Aperçu'],
            ] as const
          }
        >
          {([name, label]) => (
            <button
              type="button"
              role="tab"
              aria-selected={tab() === name ? 'true' : 'false'}
              class="flex-1 cursor-pointer py-2 text-sm text-slate-600 aria-selected:border-b-2 aria-selected:border-sky-700 aria-selected:font-semibold aria-selected:text-sky-800"
              onClick={() => setTab(name)}
            >
              {label}
            </button>
          )}
        </For>
      </div>
      <div class="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        {/* Each page has an editor of its own, whose undo history and cursor stay its own. */}
        <Show when={playground.current().id} keyed>
          {(id) => {
            const page = readPage(() => playground.current().source)
            const heading = createMemo(() => findHeading(playground.current().source, topLine()), {
              name: 'playground-heading',
            })
            return (
              <>
                <div
                  class={[
                    'min-h-0 border-slate-200 lg:block lg:border-r',
                    tab() === 'code' ? 'block' : 'hidden',
                  ]}
                >
                  <Editor
                    value={untrack(() => playground.current().source)}
                    onChange={(source) => playground.edit(source)}
                    issues={page.issues()}
                    ref={(handle) => (editor = handle)}
                    onTopLine={setTopLine}
                  />
                </div>
                <div class={['min-h-0 min-w-0 lg:block', tab() === 'page' ? 'block' : 'hidden']}>
                  {/* Shown again once its answers are deleted, its exercises from nothing. */}
                  <Show when={run() + 1} keyed>
                    {(_cleared) => (
                      <PagePreview
                        page={page}
                        store={browserStore}
                        url={answersAddress(id)}
                        heading={heading()}
                        onSource={(line) => {
                          setTab('code')
                          editor?.reveal(line)
                        }}
                        class="h-full"
                      />
                    )}
                  </Show>
                </div>
              </>
            )
          }}
        </Show>
      </div>
    </div>
  )
}
