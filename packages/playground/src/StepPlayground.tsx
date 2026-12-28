import { tw } from '@learning/components'
import { useLocation, useNavigate } from '@solidjs/router'
import 'client-only'
import { dedent } from 'es-toolkit/string'
import { createEffect, createSignal, For, Show } from 'solid-js'
import { compileStepPage } from './parse.remote'
import { browserStore, PagePreview, readPage } from './Preview'
import { decodeSource, encodeSource } from './share'
import StepEditor from './StepEditor'

const button = tw`h-8 cursor-pointer rounded-md px-2.5 text-sm whitespace-nowrap text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-sky-50 hover:text-sky-800`

/** Where this browser keeps the exercise being written, and its answers. */
const SOURCE_KEY = 'playground-step'
const ANSWERS = '/playground/step'

/** The exercise the step playground starts from: one that needs nothing but the platform. */
const starter = dedent /* step */ `
  import { tex } from '@learning/core'

  /**
   * Asks to complete the factoring of a polynomial by one of its factors: the other factor, the quotient.
   *
   * @example
   * <Quotient id="quotient" expr="x^2 - 5x + 6" factor="x - 2" />
   */
  step Quotient
    skill algebra/polynomial-division
    data
      /** The polynomial, such as \`x^2 - 5x + 6\`. */
      expr: expr
      /** A factor of the polynomial, such as \`x - 2\`. */
      factor: expr
    inputs
      attempt: polynomial

    prompt
      Complète la factorisation\u00a0:
      attempt $#expr = #factor.asFactor() \\cdot \\Big($ [attempt] $\\Big)$

    grade attempt.multiply(factor).isEqual(expr)

    feedback
      guide expanded
        example { expr: 'x^2 - 5x + 6', factor: 'x - 2', attempt: 'x + 3' }
        say
          <p>En développant ce produit, on obtient</p>
          #(tex.steps(factor.multiply(attempt).expand().steps()))
          <p>et non $#expr$.</p>
`

function deleteAnswers() {
  for (const key of Object.keys(localStorage))
    if (key.startsWith(`${ANSWERS}:`)) localStorage.removeItem(key)
}

/**
 * The step playground: a `.step` file beside its examples, the exercise as a page shows it, to answer.
 * The file stays in this browser; a link shares it by holding it in its hash.
 */
export default function StepPlayground() {
  const location = useLocation()
  const navigate = useNavigate()
  const [source, setSource] = createSignal(localStorage.getItem(SOURCE_KEY) ?? starter, {
    name: 'step-playground-source',
  })
  createEffect(source, (text) => localStorage.setItem(SOURCE_KEY, text))
  const [tab, setTab] = createSignal<'code' | 'page'>('code', { name: 'step-playground-tab' })
  const [status, setStatus] = createSignal('', { name: 'step-playground-status' })
  /** Shown again to start its exercises from nothing, once their answers are deleted. */
  const [run, setRun] = createSignal(0, { name: 'step-playground-run' })
  const page = readPage(source, compileStepPage)

  const replace = (text: string, message: string) => {
    deleteAnswers()
    setSource(text)
    setRun((n) => n + 1)
    setStatus(message)
  }

  // A shared exercise, in the address's hash, which takes the place of the one written here.
  createEffect(
    () => location.hash,
    (hash) => {
      let current = true
      if (hash) {
        void decodeSource(hash).then((shared) => {
          if (!current || shared === undefined) return
          navigate(`${location.pathname}${location.search}`, { replace: true, scroll: false })
          if (shared === source()) return
          if (
            source() === starter ||
            window.confirm("Remplacer l'exercice écrit ici par celui du lien\u202f?")
          )
            replace(shared, 'Exercice partagé ouvert.')
        })
      }
      return () => {
        current = false
      }
    },
  )

  const share = async () => {
    const link = `${window.location.origin}${location.pathname}#${await encodeSource(source())}`
    try {
      await navigator.clipboard.writeText(link)
      setStatus('Lien copié\u00a0: il ouvre une copie de cet exercice.')
    } catch {
      window.prompt('Copiez ce lien, qui ouvre une copie de cet exercice\u00a0:', link)
    }
  }

  const download = () => {
    const name = /^step\s+(\w+)/m.exec(source())?.[1] ?? 'Exercice'
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([source()], { type: 'text/plain' }))
    link.download = `${name}.step`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <div class="flex h-[calc(100dvh-3.5rem-1px)] flex-col bg-white">
      <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2 sm:px-4">
        <h1 class="text-base font-semibold text-slate-800">Atelier d'exercices</h1>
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
              deleteAnswers()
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
              if (window.confirm("Revenir à l'exemple de départ, en perdant cet exercice\u202f?"))
                replace(starter, 'Exemple de départ rétabli.')
            }}
          >
            Recommencer
          </button>
        </div>
      </div>
      <div role="tablist" class="flex border-b border-slate-200 lg:hidden">
        <For
          each={
            [
              ['code', 'Code'],
              ['page', 'Exercice'],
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
        <div
          class={[
            'min-h-0 border-slate-200 lg:block lg:border-r',
            tab() === 'code' ? 'block' : 'hidden',
          ]}
        >
          <StepEditor value={source()} onChange={setSource} issues={page.issues()} />
        </div>
        <div class={['min-h-0 min-w-0 lg:block', tab() === 'page' ? 'block' : 'hidden']}>
          {/* Shown again once its answers are deleted, its exercises from nothing. */}
          <Show when={run() + 1} keyed>
            {(_cleared) => (
              <PagePreview page={page} store={browserStore} url={ANSWERS} class="h-full" />
            )}
          </Show>
        </div>
      </div>
    </div>
  )
}
