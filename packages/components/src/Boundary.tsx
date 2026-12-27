import { faRotateRight, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import type { JSX } from '@solidjs/web'
import { createEffect, Errored, Loading, Show } from 'solid-js'
import { cn } from './classes'
import { Fa } from './Fa'
import { useLang } from './Meta'
import { Spinner } from './Spinner'

const labels = {
  fr: {
    loading: 'Chargement',
    failed: "Cette partie n'a pas pu s'afficher",
    retry: 'Réessayer',
    details: 'Détails techniques',
  },
  en: {
    loading: 'Loading',
    failed: "This part couldn't be shown",
    retry: 'Try again',
    details: 'Technical details',
  },
}

/** What an error says to whoever reads the page: its message, or what it is when it has none. */
function describeError(error: unknown) {
  if (error instanceof Error) return error.message || error.name
  if (typeof error === 'object' && error !== null && 'message' in error)
    return String(error.message)
  return String(error)
}

/** What an error holds for whoever fixes it: its stack, and those of its causes. */
function detailError(error: unknown): string {
  if (error instanceof Error) {
    const own = error.stack ?? `${error.name}: ${error.message}`
    return error.cause === undefined ? own : `${own}\n\nCaused by: ${detailError(error.cause)}`
  }
  try {
    // JSON writes nothing of these, though its type says it returns a string.
    if (error === undefined || typeof error === 'function' || typeof error === 'symbol')
      return String(error)
    return JSON.stringify(error, null, 2)
  } catch {
    return String(error)
  }
}

/**
 * What replaces content that threw: what went wrong, a button that renders it again (`reset`, which `Boundary` gives),
 * and, folded, the error's stack, to send to whoever maintains the site. The error is also logged to the console.
 */
export function ErrorFallback(props: { error: unknown; reset?: () => void }) {
  const lang = useLang()
  const label = () => labels[lang() === 'en' ? 'en' : 'fr']
  createEffect(
    () => props.error,
    (error) => console.error(error),
  )
  return (
    <div
      role="alert"
      class="not-prose my-4 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
    >
      <Fa icon={faTriangleExclamation} class="mt-0.5 shrink-0 text-base text-red-700" />
      <div class="min-w-0 flex-1">
        <p class="font-semibold">{label().failed}</p>
        <p class="mt-1 wrap-break-word text-red-800">{describeError(props.error)}</p>
        <Show when={props.reset}>
          {(reset) => (
            <button
              type="button"
              class="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-3 py-1.5 font-semibold text-red-800 ring-1 ring-red-200 hover:bg-red-100"
              onClick={() => reset()()}
            >
              <Fa icon={faRotateRight} />
              {label().retry}
            </button>
          )}
        </Show>
        <details class="mt-3">
          <summary class="cursor-pointer text-xs text-red-700">{label().details}</summary>
          <pre class="mt-2 max-h-64 overflow-auto rounded-lg bg-white/70 p-3 text-xs whitespace-pre-wrap text-red-950">
            {detailError(props.error)}
          </pre>
        </details>
      </div>
    </div>
  )
}

/**
 * What stands for content while it loads: the site's spinner and what loads, `Chargement du profil`.
 * It appears only after a moment (`animate-appear`), so that what loads quickly doesn't flash.
 */
export function Pending(props: { label?: string; class?: string }) {
  const lang = useLang()
  const label = () => props.label ?? labels[lang() === 'en' ? 'en' : 'fr'].loading
  return (
    <div
      role="status"
      aria-busy="true"
      class={cn(
        'flex animate-appear items-center justify-center gap-3 py-6 text-sm text-slate-500',
        props.class,
      )}
    >
      <Spinner decorative class="size-5 border-2" />
      <span>{label()}</span>
    </div>
  )
}

/**
 * Grey shapes where a large block will be, laid out as it is, its bars `Skeleton.Bar`:
 * the page keeps its layout while it loads, rather than jump once it has.
 *
 * @example
 * <Boundary fallback={<Skeleton label="Chargement des étudiant·es"><Skeleton.Bar class="h-10" /></Skeleton>}>
 */
export const Skeleton = Object.assign(
  (props: { label?: string; class?: string; children: JSX.Element }) => {
    const lang = useLang()
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={props.label ?? labels[lang() === 'en' ? 'en' : 'fr'].loading}
        class={cn('flex flex-col gap-3', props.class)}
      >
        {props.children}
      </div>
    )
  },
  {
    /** A grey bar of the skeleton, a line of text by default, sized by `class`. */
    Bar: (props: { class?: string }) => (
      <div aria-hidden="true" class={cn('h-4 animate-pulse rounded-md bg-gray-100', props.class)} />
    ),
  },
)

type BoundaryProps = { children: JSX.Element; on?: unknown } & (
  | {
      /** What loads, shown beside a spinner: `Chargement du test`; `true` says « Chargement ». */
      loading?: string | true
      fallback?: undefined
    }
  | {
      /** What stands for the content while it loads, such as a `Skeleton`. */
      fallback: JSX.Element
      loading?: undefined
    }
)

/**
 * Content that waits for something, and may fail: meanwhile its `loading` label or its `fallback`, nothing without either;
 * if it throws, what went wrong, with a button that tries again (`ErrorFallback`).
 */
export function Boundary(props: BoundaryProps) {
  return (
    <Errored fallback={(err, reset) => <ErrorFallback error={err()} reset={reset} />}>
      <Loading
        on={props.on}
        fallback={
          props.loading === undefined ? (
            props.fallback
          ) : (
            <Pending label={props.loading === true ? undefined : props.loading} />
          )
        }
      >
        {props.children}
      </Loading>
    </Errored>
  )
}
