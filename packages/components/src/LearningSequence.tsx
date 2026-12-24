import { type JSX } from '@solidjs/web'
import {
  children,
  createContext,
  createEffect,
  createSignal,
  Loading,
  Repeat,
  Show,
  useContext,
  type Setter,
} from 'solid-js'
import { Scope } from './Scope'

const ProgressContext = createContext<{ step: () => number; setStep: Setter<number> }>()

export function LearningSequence(props: { children: JSX.Element[] }) {
  const [step, setStep] = createSignal(0)
  return (
    <ProgressContext value={{ step, setStep }}>
      <Scope>
        {() => {
          const resolved = children(() => props.children)
          return (
            <Repeat count={resolved.toArray().length}>
              {(i) => <Show when={i <= step()}>{resolved.toArray()[i]}</Show>}
            </Repeat>
          )
        }}
      </Scope>
    </ProgressContext>
  )
}

export function Steps(props: { children: JSX.Element[] }) {
  const [step, setStep] = createSignal(0)
  const go = (target: number) => document.startViewTransition(() => setStep(target))
  const resolved = children(() => props.children)
  const count = () => resolved.toArray().length
  return (
    <div class="not-prose my-6 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200" data-steps>
      {/* Above, each step by its number, to jump to it; below, the buttons that a reader reaches once a step is read. */}
      <ol class="flex flex-wrap items-center justify-center gap-y-2 border-b border-slate-100 px-4 py-3">
        <Repeat count={count()}>
          {(i) => (
            <li class="flex items-center">
              <Show when={i > 0}>
                <span
                  class={[
                    'h-0.5 w-6 transition-colors sm:w-10',
                    i <= step() ? 'bg-sky-500' : 'bg-slate-200',
                  ]}
                />
              </Show>
              <button
                type="button"
                class={[
                  'flex size-8 cursor-pointer items-center justify-center rounded-full text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600',
                  i === step()
                    ? 'bg-sky-600 text-white shadow-sm'
                    : i < step()
                      ? 'bg-sky-100 text-sky-800 hover:bg-sky-200'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                ]}
                aria-label={`Étape ${i + 1}`}
                aria-current={i === step() ? 'step' : undefined}
                onClick={() => go(i)}
              >
                {i + 1}
              </button>
            </li>
          )}
        </Repeat>
      </ol>
      <div class="px-6 py-5">
        {/* Every step is rendered, the others hidden: the server sends them all, so the page hydrates. */}
        <Repeat count={count()}>
          {(i) => <div hidden={i !== step()}>{resolved.toArray()[i]}</div>}
        </Repeat>
      </div>
      <div class="flex items-center justify-between gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50 px-4 py-2.5">
        <button
          type="button"
          class="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 disabled:invisible"
          onClick={() => go(step() - 1)}
          disabled={step() === 0}
        >
          ← Précédent
        </button>
        <span class="text-xs text-slate-500">
          Étape {step() + 1} sur {count()}
        </span>
        <button
          type="button"
          class="cursor-pointer rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sky-600 disabled:invisible"
          onClick={() => go(step() + 1)}
          disabled={step() === count() - 1}
        >
          Suivant →
        </button>
      </div>
    </div>
  )
}

export function CheckPoint(props: {
  /** Moves on by itself once true; without it, a button lets the reader move on. */
  passed?: boolean | (() => boolean | Promise<boolean>)
  /** Shown once passed; a function renders its own way to move on instead. */
  children?: ((advance: () => void) => JSX.Element) | JSX.Element
}) {
  const ctx = useContext(ProgressContext)
  const [passed, setPassed] = createSignal(async () => {
    if (typeof props.passed === 'function') return props.passed()
    return props.passed ?? false
  })
  createEffect(passed, (passed, prev) => {
    if (passed && !prev) document.startViewTransition(() => ctx.setStep((step) => step + 1))
  })
  // eslint-disable-next-line solid/components-return-once -- A sequence's children don't change from a function to elements.
  if (typeof props.children === 'function') return props.children(() => setPassed(true))
  // Its own boundary: while the condition is pending, the parts before it stay on screen.
  return (
    <Loading>
      <Show when={props.passed === undefined}>
        <button
          class="mx-auto mt-4 block rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => setPassed(true)}
          disabled={passed()}
        >
          Continuer à lire ↓
        </button>
      </Show>
      <Show when={passed()}>{props.children}</Show>
    </Loading>
  )
}
