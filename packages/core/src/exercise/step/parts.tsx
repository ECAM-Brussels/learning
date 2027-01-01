import { Boundary, FeedbackContext } from '@learning/components'
import { dynamic, type JSX } from '@solidjs/web'
import { For, Match, Show, Switch, type Accessor } from 'solid-js'
import { SkillContext, StepContext } from '../context'
import { OptionsContext, type Options } from '../options'
import type { Merge, StepProps, StepSchema, TypesOf } from '../stepProps'

/** What the steps inside a step's boundary inherit from it. */
export type BoundaryStep = {
  stepContext: Accessor<StepContext>
  rawOptions: Accessor<Partial<Options>>
  options: Accessor<Options<'output'>>
  correct: Accessor<boolean | undefined>
  marks: Accessor<Record<string, boolean> | undefined>
}

/**
 * Around a step's prompt, help or feedback: the steps inside come `offset` places after it,
 * one level deeper, and inherit its options, except those that can't be:
 * after a wrong answer that may be resubmitted, the remediation is read-only.
 */
export function StepBoundary(props: {
  step: BoundaryStep
  /** What stands for the step while it loads, such as its placeholder; or `loading`, what loads, beside a spinner. */
  fallback?: JSX.Element
  loading?: string
  children?: JSX.Element
  offset?: number
}) {
  const offset = () => props.offset ?? 0
  const options = () => props.step.options()
  return (
    <StepContext
      value={() => ({
        ...props.step.stepContext(),
        position: props.step.stepContext().position + offset(),
      })}
    >
      <OptionsContext
        value={() => ({
          ...props.step.rawOptions(),
          depth: options().depth + offset(),
          video: null,
          ...(options().allowResubmissions && props.step.correct() === false
            ? { allowResubmissions: false, readOnly: true }
            : {}),
        })}
      >
        <FeedbackContext
          value={{
            get correct() {
              return options().showFeedback ? props.step.correct() : undefined
            },
            mark: (field) => {
              const correct = props.step.correct()
              if (!options().showFeedback || correct === undefined) return undefined
              return props.step.marks()?.[field] ?? correct
            },
          }}
        >
          <SkillContext value={null}>
            <Show
              when={props.loading}
              fallback={<Boundary fallback={props.fallback}>{props.children}</Boundary>}
            >
              {(loading) => <Boundary loading={loading()}>{props.children}</Boundary>}
            </Show>
          </SkillContext>
        </FeedbackContext>
      </OptionsContext>
    </StepContext>
  )
}

/** What follows a step once answered correctly: its `children`, given the data, the answer and the values when a function. */
export function Next<S extends StepSchema, B, A>(props: {
  children: StepProps<S, B, A>['children']
  data: TypesOf<S>['data']
  inputs: TypesOf<S>['inputs']
  computed: Merge<B, A>
  neededHelp: boolean
}) {
  return (
    <Show
      when={typeof props.children === 'function' && props.children}
      fallback={<>{props.children}</>}
    >
      {(next) => {
        const NextComponent = dynamic(() => next())
        return (
          <NextComponent
            data={props.data}
            inputs={props.inputs}
            computed={props.computed}
            neededHelp={props.neededHelp}
          />
        )
      }}
    </Show>
  )
}

/** The messages of the checks the draft fails, which the student sees until they hold. */
export function CheckMessages(props: { messages: string[] }) {
  return (
    <For each={props.messages}>
      {(message) => (
        <p
          class="mx-auto my-3 w-fit rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-900 ring-1 ring-amber-200"
          data-check-message
        >
          {message}
        </p>
      )}
    </For>
  )
}

/** Says that the answer wasn't saved, and stays in its field: without it, the button would only come back. */
export function SubmissionFailed() {
  return (
    <p
      role="alert"
      class="mx-auto my-3 w-fit rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-900 ring-1 ring-amber-200"
    >
      Ta réponse n'a pas pu être enregistrée{'\u00a0'}: vérifie ta connexion, puis soumets-la à
      nouveau.
    </p>
  )
}

export function SubmitButton(props: {
  status: 'ready' | 'grading' | 'submitting'
  disabled: boolean
}) {
  return (
    <div class="mt-4 flex justify-center">
      <button
        class="cursor-pointer rounded-lg bg-sky-700 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sky-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        disabled={props.disabled}
      >
        <Switch fallback="Soumettre">
          <Match when={props.status === 'grading'}>Correction en cours...</Match>
          <Match when={props.status === 'submitting'}>Soumission en cours...</Match>
        </Switch>
      </button>
    </div>
  )
}

export function HelpButton(props: { onClick: () => void }) {
  return (
    <div class="mt-3 flex justify-center">
      <button
        type="button"
        class="cursor-pointer rounded-lg px-3 py-1 text-sm text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
        onClick={() => props.onClick()}
      >
        Aide
      </button>
    </div>
  )
}

/**
 * On the left border of an answered step, whether it was right, for whoever scrolls back through a page:
 * an icon in the margin, which no prompt's first line runs under, whatever the screen's width.
 */
export function VerdictBadge(props: { verdict: 'correct' | 'wrong' }) {
  const label = () => (props.verdict === 'correct' ? 'Réussi' : 'À revoir')
  return (
    <span
      role="img"
      aria-label={label()}
      title={label()}
      class={[
        // Centred on the step's 4px border, which starts 4px before the padding box.
        'absolute top-4.5 -left-3.25 flex size-5.5 items-center justify-center rounded-full text-white ring-2 ring-white',
        props.verdict === 'correct' ? 'bg-emerald-600' : 'bg-rose-600',
      ]}
      data-verdict={props.verdict}
    >
      <svg
        class="size-3"
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <Show when={props.verdict === 'correct'} fallback={<path d="M3 3 9 9M9 3 3 9" />}>
          <path d="M2.5 6.5 5 9l4.5-5.5" />
        </Show>
      </svg>
    </span>
  )
}
