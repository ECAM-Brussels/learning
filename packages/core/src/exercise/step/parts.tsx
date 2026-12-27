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
}) {
  return (
    <Show
      when={typeof props.children === 'function' && props.children}
      fallback={<>{props.children}</>}
    >
      {(next) => {
        const NextComponent = dynamic(() => next())
        return <NextComponent data={props.data} inputs={props.inputs} computed={props.computed} />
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

export function SubmitButton(props: {
  status: 'ready' | 'grading' | 'submitting'
  disabled: boolean
}) {
  return (
    <div class="mt-4 flex justify-center">
      <button
        class="cursor-pointer rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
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

/** In the corner of an answered step, whether it was right, for whoever scrolls back through a page. */
export function VerdictBadge(props: { verdict: 'correct' | 'wrong' }) {
  return (
    <span
      class={[
        'absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1',
        props.verdict === 'correct'
          ? 'bg-emerald-100 text-emerald-800 ring-emerald-200'
          : 'bg-rose-100 text-rose-800 ring-rose-200',
      ]}
      data-verdict={props.verdict}
    >
      {props.verdict === 'correct' ? '✓ Réussi' : '✗ À revoir'}
    </span>
  )
}
