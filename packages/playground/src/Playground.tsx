import {
  faDownload,
  faEraser,
  faRobot,
  faShareNodes,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons'
import { Fa, FileTabs, tw, type EditorHandle } from '@learning/components'
import { findHeading } from '@learning/mdx/language'
import { useLocation, useNavigate } from '@solidjs/router'
import 'client-only'
import { createEffect, createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { allowed } from './components'
import Editor from './Editor'
import type { EditorError } from './editorErrors'
import {
  adoptStepPlayground,
  answersAddress,
  createPage,
  createStepPage,
  deleteAnswers,
  findTitle,
  readCurrent,
  readPages,
  writeCurrent,
  writePages,
  type PlaygroundPage,
} from './pages'
import { browserStore, PagePreview, readPage } from './Preview'
import { listErrors, writeErrors, writePrompt } from './prompt'
import { decodePage, decodeStepLink, encodePage } from './share'
import StepEditor from './StepEditor'
import { markdownSnippets, templates } from './templates'
import { MAX_FILES, STEP_FILE_NAME, type Issue, type StepFile } from './tree'

const button = tw`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-sm whitespace-nowrap text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-sky-50 hover:text-sky-800 disabled:cursor-default disabled:opacity-50`
const select = tw`h-8 max-w-56 cursor-pointer rounded-md bg-white px-2 text-sm text-slate-700 ring-1 ring-slate-200 hover:ring-sky-300`

/** A new file's code: a step named as the file, to start from. */
const newStep = (name: string) => `step ${name}
  data
    expr: expr
    variable: variable of expr
  inputs
    attempt: expr

  prompt
    Détermine une racine de $#expr$.
    attempt $#variable =$ [attempt]

  grade expr.checkRoot(attempt, variable)
`

/** `import … from './Old.step'` as `import … from './New.step'`, in a page or a file. */
const renameImports = (source: string, from: string, to: string) =>
  source.replaceAll(
    new RegExp(`(['"])\\./${from.replaceAll('.', '\\.')}\\1`, 'g'),
    (_, quote: string) => `${quote}./${to}${quote}`,
  )

/** The pages of this browser, and the one shown, kept in `localStorage` as they change. */
function createPages() {
  const stored = readPages()
  // The file the step playground kept, which this one took the place of, as a page of its own.
  const adopted = adoptStepPlayground()
  const kept = adopted ? [...stored, adopted] : stored
  const initial = kept.length > 0 ? kept : [createPage(templates[0]!.source)]
  const [pages, setPages] = createSignal<PlaygroundPage[]>(initial, { name: 'playground-pages' })
  const first = adopted?.id ?? readCurrent()
  const [currentId, setCurrentId] = createSignal(
    initial.some((page) => page.id === first) ? first! : initial[0]!.id,
    { name: 'playground-current' },
  )
  createEffect(pages, writePages)
  createEffect(currentId, writeCurrent)
  const current = createMemo(() => pages().find((page) => page.id === currentId()) ?? pages()[0]!, {
    name: 'playground-current-page',
  })
  const change = (update: (page: PlaygroundPage) => PlaygroundPage) => {
    const id = currentId()
    setPages((all) => all.map((page) => (page.id === id ? update(page) : page)))
  }
  return {
    pages,
    current,
    select: setCurrentId,
    /**
     * Adds a page and shows it, or shows the one that already holds this source and these files,
     * as a link opened twice does.
     */
    open(source: string, files: StepFile[] = [], reuse = false) {
      const same = reuse
        ? pages().find(
            (page) =>
              page.source === source && JSON.stringify(page.files) === JSON.stringify(files),
          )
        : undefined
      if (same) return setCurrentId(same.id)
      const page = createPage(source, files)
      setPages((all) => [...all, page])
      setCurrentId(page.id)
    },
    edit(source: string) {
      change((page) => ({ ...page, source }))
    },
    editFile(name: string, source: string) {
      change((page) => ({
        ...page,
        files: page.files.map((file) => (file.name === name ? { name, source } : file)),
      }))
    },
    addFile(name: string) {
      change((page) => ({
        ...page,
        files: [...page.files, { name, source: newStep(name.replace(/\.step$/, '')) }],
      }))
    },
    /** Renames a file, and the imports of it in the page and its other files. */
    renameFile(from: string, to: string) {
      change((page) => ({
        source: renameImports(page.source, from, to),
        id: page.id,
        files: page.files.map((file) => ({
          name: file.name === from ? to : file.name,
          source: renameImports(file.source, from, to),
        })),
      }))
    },
    removeFile(name: string) {
      change((page) => ({ ...page, files: page.files.filter((file) => file.name !== name) }))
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

/** How pages are written, for an assistant that doesn't know it (`writeGuide`), which the site serves. */
async function fetchGuide() {
  const response = await fetch('/llms.txt')
  if (!response.ok) throw new Error(`The guide answered ${response.status}`)
  return response.text()
}

/**
 * Copies a text that may take a moment to come, handed to the clipboard as a promise:
 * Safari refuses a copy that no longer follows the click at once.
 */
const copyLater = (text: Promise<string>) =>
  navigator.clipboard.write([
    new ClipboardItem({
      'text/plain': text.then((written) => new Blob([written], { type: 'text/plain' })),
    }),
  ])

/** The tab of the page's own source, beside those of its `.step` files, which are their names. */
const PAGE = ''

/**
 * The name a visitor gives a file, as a word ending in `.step`, or why it can't be one:
 * a word, not already the name of another file of the page.
 */
function readFileName(
  answer: string,
  taken: readonly string[],
): { name: string } | { error: string } {
  const trimmed = answer.trim()
  const name = trimmed.endsWith('.step') ? trimmed : `${trimmed}.step`
  if (!STEP_FILE_NAME.test(name))
    return {
      error:
        'Un nom de fichier est un mot, de lettres, de chiffres et de _, qui commence par une lettre\u00a0: Factor.step.',
    }
  if (taken.includes(name)) return { error: `La page a déjà un fichier ${name}.` }
  return { name }
}

/**
 * The playground: pages written in MDX, each beside what it shows, with the `.step` files it imports,
 * kept in this browser only.
 * A link shares a page and its files by holding them in its hash, which opens a copy of them.
 * `fromStepPlayground` is where to go from the address of the step playground, which this one took the place of:
 * a link to it opens its `.step` file as a page.
 */
export default function Playground(props: { fromStepPlayground?: string }) {
  const playground = createPages()
  const location = useLocation()
  const navigate = useNavigate()
  const [tab, setTab] = createSignal<'code' | 'page'>('code', { name: 'playground-tab' })
  /** The file the editor shows: the page's source (`PAGE`), or one of its files, by its name. */
  const [shownFile, setShownFile] = createSignal(PAGE, { name: 'playground-file' })
  const files = () => playground.current().files
  /** The file shown, unless it was deleted or renamed meanwhile, or the page changed. */
  const active = () => (files().some((file) => file.name === shownFile()) ? shownFile() : PAGE)
  const [status, setStatus] = createSignal('', { name: 'playground-status' })
  /** Shown again to start its exercises from nothing, once its answers are deleted. */
  const [run, setRun] = createSignal(0, { name: 'playground-run' })
  let editor: EditorHandle | undefined

  // A shared page, in the address's hash, whether it is opened or pasted into the address of an open playground.
  createEffect(
    () => location.hash,
    (hash) => {
      let current = true
      const leaveStepPlayground = props.fromStepPlayground
      if (leaveStepPlayground) {
        // The address as it was opened: the router may not give its hash yet.
        void decodeStepLink(window.location.hash).then((step) => {
          if (!current) return
          // Saved at once: the playground at the address it goes to reads the pages as it starts.
          if (step !== undefined) {
            const page = createStepPage(step)
            writePages([...playground.pages(), page])
            writeCurrent(page.id)
          }
          navigate(leaveStepPlayground, { replace: true, scroll: false })
        })
      } else if (hash) {
        void decodePage(hash).then((shared) => {
          if (!current || shared === undefined) return
          playground.open(shared.source, shared.files, true)
          setStatus('Page partagée ouverte, copiée dans vos pages.')
          navigate(`${location.pathname}${location.search}`, { replace: true, scroll: false })
        })
      }
      return () => {
        current = false
      }
    },
  )

  // The page shown, once its option is there: a `value` bound to the select is set before a new page's option is added.
  let pageMenu: HTMLSelectElement | undefined
  createEffect(
    () => [playground.pages(), playground.current().id] as const,
    ([, id]) => {
      if (pageMenu) pageMenu.value = id
    },
  )

  // The line the editor shows at its top, whose heading the preview shows.
  const [topLine, setTopLine] = createSignal(0, { name: 'playground-top-line' })

  /** The file shown as a file, the page's or a `.step` file, to start a course's page from. */
  const download = () => {
    const shown = files().find((file) => file.name === active())
    let name: string
    let blob: Blob
    if (shown) {
      name = shown.name
      blob = new Blob([shown.source], { type: 'text/plain' })
    } else {
      const { source } = playground.current()
      const title = findTitle(source)
        .normalize('NFD')
        .replaceAll(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/g, '-')
        .replaceAll(/^-|-$/g, '')
      name = `${title || 'page'}.mdx`
      blob = new Blob([source], { type: 'text/markdown' })
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = name
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const addFile = () => {
    if (files().length >= MAX_FILES) return setStatus(`Une page a au plus ${MAX_FILES} fichiers.`)
    const taken = files().map((file) => file.name)
    let suggested = 'Exercice'
    for (let n = 2; taken.includes(`${suggested}.step`); n++) suggested = `Exercice${n}`
    const answer = window.prompt('Nom du nouveau fichier\u00a0:', `${suggested}.step`)
    if (answer === null) return
    const read = readFileName(answer, taken)
    if ('error' in read) return setStatus(read.error)
    playground.addFile(read.name)
    setShownFile(read.name)
    setTab('code')
    setStatus(
      `Importez-le dans la page\u00a0: import { ${read.name.replace(/\.step$/, '')} } from './${read.name}'`,
    )
  }

  const renameFile = (from: string) => {
    const answer = window.prompt(
      `Nouveau nom de ${from}, que la page et ses fichiers importent sous ce nom\u00a0:`,
      from,
    )
    if (answer === null || answer.trim() === from) return
    const read = readFileName(
      answer,
      files()
        .map((file) => file.name)
        .filter((name) => name !== from),
    )
    if ('error' in read) return setStatus(read.error)
    playground.renameFile(from, read.name)
    setShownFile(read.name)
  }

  const removeFile = (name: string) => {
    if (!window.confirm(`Supprimer le fichier ${name}\u202f?`)) return
    playground.removeFile(name)
    setShownFile(PAGE)
  }

  const share = async () => {
    const { source } = playground.current()
    const link = `${window.location.origin}${location.pathname}#${await encodePage({ source, files: files() })}`
    try {
      await navigator.clipboard.writeText(link)
      setStatus('Lien copié\u00a0: il ouvre une copie de cette page et de ses fichiers.')
    } catch {
      window.prompt('Copiez ce lien, qui ouvre une copie de cette page\u00a0:', link)
    }
  }

  const copy = async (text: Promise<string>, done: string) => {
    try {
      await copyLater(text)
      setStatus(done)
    } catch {
      setStatus("La copie a échoué\u00a0: réessayez, ou autorisez l'accès au presse-papiers.")
    }
  }
  const askAssistant = () => {
    const page = { source: playground.current().source, files: files() }
    return copy(
      fetchGuide().then((guide) => writePrompt(guide, page)),
      'Copié\u00a0: collez-le dans votre assistant, puis écrivez votre demande à la fin.',
    )
  }
  const copyErrors = (issues: readonly Issue[], runError: string | undefined) =>
    copy(
      Promise.resolve(
        writeErrors({ source: playground.current().source, files: files() }, issues, runError),
      ),
      'Erreurs copiées\u00a0: collez-les dans la même conversation.',
    )

  const snippets = [
    ...markdownSnippets,
    ...Object.entries(allowed)
      .filter(([, entry]) => entry.snippet)
      .map(([name, entry]) => ({ name, snippet: entry.snippet })),
  ]

  return (
    <div class="flex h-[calc(100dvh-3.5rem-1px)] flex-col bg-white">
      <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2 sm:px-4">
        <label
          class="flex items-center gap-2 text-sm text-slate-600"
          title={
            'Les pages que vous avez écrites ici, gardées dans ce navigateur\u00a0: choisissez celle à afficher. Une page porte le nom de son premier titre (# …)\u00a0: changez-le pour la renommer.'
          }
        >
          Mes pages
          <select
            ref={pageMenu}
            class={select}
            onChange={(e) => playground.select(e.currentTarget.value)}
          >
            <For each={playground.pages()}>
              {(page) => <option value={page.id}>{findTitle(page.source)}</option>}
            </For>
          </select>
        </label>
        <select
          class={select}
          aria-label="Nouvelle page"
          title="Ajoute une page à vos pages, à partir d'un modèle."
          value=""
          onChange={(e) => {
            const template = templates[Number(e.currentTarget.value)]
            e.currentTarget.value = ''
            if (template) playground.open(template.source, template.files)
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
          title="Écrit dans la page, où est le curseur, un composant ou un bloc à compléter."
          value=""
          onChange={(e) => {
            const chosen = snippets[Number(e.currentTarget.value)]
            e.currentTarget.value = ''
            if (chosen) {
              setTab('code')
              setShownFile(PAGE)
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
          <button
            type="button"
            class={button}
            title="Copie votre page et l'explication de sa syntaxe, à coller dans ChatGPT, Claude ou un autre assistant."
            onClick={() => void askAssistant()}
          >
            <Fa icon={faRobot} />
            Demander à une IA
          </button>
          <button
            type="button"
            class={button}
            title="Copie un lien qui ouvre une copie de cette page et de ses fichiers."
            onClick={() => void share()}
          >
            <Fa icon={faShareNodes} />
            Partager
          </button>
          <button
            type="button"
            class={button}
            title="Télécharge le fichier affiché dans l'éditeur, pour le mettre dans un cours."
            onClick={download}
          >
            <Fa icon={faDownload} />
            Télécharger
          </button>
          <button
            type="button"
            class={button}
            title="Efface les réponses données aux exercices de cette page, pour les recommencer."
            onClick={() => {
              deleteAnswers(playground.current().id)
              setRun((n) => n + 1)
              setStatus('Réponses effacées.')
            }}
          >
            <Fa icon={faEraser} />
            Effacer les réponses
          </button>
          <button
            type="button"
            class={button}
            title="Supprime cette page, ses fichiers et ses réponses."
            onClick={() => {
              if (
                window.confirm(
                  `Supprimer «\u00a0${findTitle(playground.current().source)}\u00a0» et ses réponses\u202f?`,
                )
              )
                playground.remove()
            }}
          >
            <Fa icon={faTrashCan} />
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
            const page = readPage(() => playground.current().source, files)
            /** Whether the page's source (`undefined`) or a file has an error, which its tab shows. */
            const hasErrors = (name: string | undefined) =>
              page.issues().some((issue) => issue.file === name && issue.severity === 'error')
            // What only the editors find, by file (`PAGE` for the page), and what the page says as it fails to run:
            // TypeScript alone knows that a component doesn't exist, or has no such prop.
            const [editorErrors, setEditorErrors] = createSignal<Record<string, EditorError[]>>(
              {},
              { name: 'playground-editor-errors' },
            )
            const keepErrors = (name: string) => (errors: EditorError[]) =>
              setEditorErrors((all) => ({ ...all, [name]: errors }))
            const [runError, setRunError] = createSignal<string | undefined>(undefined, {
              name: 'playground-run-error',
            })
            const errors = createMemo(
              () =>
                listErrors(
                  page.issues(),
                  editorErrors()[PAGE] ?? [],
                  files().map(({ name }) => ({ name, errors: editorErrors()[name] ?? [] })),
                ),
              { name: 'playground-all-errors' },
            )
            const heading = createMemo(() => findHeading(playground.current().source, topLine()), {
              name: 'playground-heading',
            })
            return (
              <>
                <div
                  class={[
                    'min-h-0 flex-col border-slate-200 lg:flex lg:border-r',
                    tab() === 'code' ? 'flex' : 'hidden',
                  ]}
                >
                  <FileTabs
                    main={{ name: 'Page', hasErrors: hasErrors(undefined) }}
                    files={files().map((file) => ({
                      name: file.name,
                      hasErrors: hasErrors(file.name),
                    }))}
                    active={active() === PAGE ? undefined : active()}
                    onSelect={(name) => setShownFile(name ?? PAGE)}
                    onAdd={addFile}
                    addLabel="Nouveau fichier .step"
                    onRename={renameFile}
                    onRemove={removeFile}
                  />
                  <div class={['min-h-0 flex-1', active() === PAGE ? 'block' : 'hidden']}>
                    <Editor
                      path={`/playground/${id}/index.mdx`}
                      value={untrack(() => playground.current().source)}
                      onChange={(source) => playground.edit(source)}
                      issues={page.issues().filter((issue) => issue.file === undefined)}
                      declarations={page.declarations()}
                      onHandle={(handle) => (editor = handle)}
                      onTopLine={setTopLine}
                      onErrors={keepErrors(PAGE)}
                    />
                  </div>
                  {/* An editor for each file, whose undo history and cursor stay its own. */}
                  <For each={files()} keyed={(file) => file.name}>
                    {(file) => (
                      <div
                        class={['min-h-0 flex-1', active() === file().name ? 'block' : 'hidden']}
                      >
                        <StepEditor
                          path={`/playground/${id}/${untrack(() => file().name)}`}
                          value={file().source}
                          onChange={(source) => playground.editFile(file().name, source)}
                          issues={page.issues().filter((issue) => issue.file === file().name)}
                          onErrors={(errors) => keepErrors(file().name)(errors)}
                        />
                      </div>
                    )}
                  </For>
                  <Show when={errors().length > 0 || runError() !== undefined}>
                    <div class="flex justify-end border-t border-slate-200 bg-slate-50 px-3 py-1.5">
                      <button
                        type="button"
                        class="cursor-pointer text-sm text-sky-800 hover:underline"
                        title="Copie la page et ses erreurs, à coller dans la conversation avec votre assistant."
                        onClick={() => void copyErrors(errors(), runError())}
                      >
                        Copier les erreurs pour l'IA
                      </button>
                    </div>
                  </Show>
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
                        onRunError={setRunError}
                        onSource={(line) => {
                          setTab('code')
                          setShownFile(PAGE)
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
