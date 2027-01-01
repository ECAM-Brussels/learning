import { Attempt, ClientOnly, cn, ErrorFallback, Form, tw } from '@learning/components'
import { dynamic, isServer } from '@solidjs/web'
import {
  createMemo,
  createSignal,
  Errored,
  flush,
  Loading,
  omit,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import { getUser } from '../auth'
import { createIsVisible } from '../visibility'
import { AnswerStorage, exerciseAnchor, StepContext, useScrollWhenLinked } from './context'
import local from './context.local'
import remote from './context.remote'
import { computeAnswered } from './grade'
import { GradingTools } from './grading'
import { toolClass } from './grading/shared'
import { currentVersion } from './migrate'
import { ExerciseOptions } from './options'
import { ExercisePlaceholder } from './placeholder'
import { createMemoryContext, PreviewContext } from './preview'
import { ExerciseStats } from './stats'
import { useComputed } from './step/computed'
import { preloadFields, useDraft } from './step/draft'
import { useStepOptions } from './step/options'
import {
  CheckMessages,
  HelpButton,
  Next,
  StepBoundary,
  SubmissionFailed,
  SubmitButton,
  VerdictBadge,
} from './step/parts'
import { useStepPlace } from './step/place'
import type { StepBodyProps } from './step/props'
import { useRecording } from './step/recording'
import { useSavedStep } from './step/saved'
import { useSkill } from './step/skill'
import { createGradeSaved, useSaveWhenSeen, useSubmission } from './step/submission'
import { useHelp, useReset, useStats } from './step/tools'
import { usePlayTurns, usePreviewTurns } from './step/turns'
import {
  resolveData,
  type Nothing,
  type Solution,
  type StepConfig,
  type StepProps,
  type StepSchema,
  type TypesOf,
} from './stepProps'
import { compileValues } from './values'
import { StepVideo } from './video'

/**
 * Where the step saves its answers: in memory for a preview, where `AnswerStorage` says,
 * else in the database for a signed-in student, and in `localStorage` for a guest.
 */
function useExerciseContext() {
  const preview = useContext(PreviewContext)
  if (preview) return () => preview.context
  const storage = useContext(AnswerStorage)
  if (storage) return () => storage.context
  return createMemo(async () => {
    const user = await getUser()
    return user ? remote : local
  }, {})
}

/**
 * An exercise written in place, without a step made by `createStep`.
 * Prefer `createStep`: a step is reusable, can be placed in other steps' feedback, and its data is typed.
 * `id` names the exercise on its page, to save its answers.
 */
export function Step<S extends StepSchema, B = Nothing, A = Nothing>(
  props: StepProps<S, B, A> & { id?: string; solution?: Solution<S> },
) {
  return <StepWithInternals {...props} />
}

/** A step, with what only `createStep` and `Self` give it. */
export function StepWithInternals<S extends StepSchema, B = Nothing, A = Nothing>(
  props: StepBodyProps<S, B, A>,
) {
  // The body's effects are owned here, outside the step's own boundaries:
  // without this one, an error they read, such as a missing id, would replace the whole page.
  // Steps render in the browser only: what they compute, CAS expressions included, can't be sent from the server.
  // In a page, each waits until it nears the screen, so that a long page shows before all its exercises have rendered.
  const inherited = useContext(StepContext)
  // Before the step waits to near the screen, and for its data: MathLive then downloads while the page hydrates.
  // The step's schema is fixed (createStep's), read once.
  if (!isServer) preloadFields(untrack(() => props.schema.inputs))
  const anchor = () => (!inherited && props.id ? exerciseAnchor(props.id) : undefined)
  return (
    <ClientOnly fallback={<ExercisePlaceholder />} whenNear id={anchor()}>
      <Errored fallback={(err, reset) => <ErrorFallback error={err()} reset={reset} />}>
        {/*
          What the body reads outside the step's own boundaries, such as whether to show its tools, waits here, not the page.
          A step within another, or within a sequence, waits in the boundary they have around it:
          with one of its own, the step that follows another in a feedback never showed (Solid 2.0.5).
        */}
        <Show when={!inherited} fallback={<StepBody {...props} />}>
          <Loading fallback={<ExercisePlaceholder id={anchor()} />}>
            <StepBody {...props} />
          </Loading>
        </Show>
      </Errored>
    </ClientOnly>
  )
}

const stateClass = {
  awaiting: tw`border-l-sky-500 bg-white shadow-md ring-sky-200`,
  correct: tw`border-l-emerald-500 bg-white shadow-sm ring-slate-200`,
  wrong: tw`border-l-rose-400 bg-white shadow-sm ring-slate-200`,
  answered: tw`border-l-slate-300 bg-slate-50 shadow-sm ring-slate-200`,
}

function StepBody<S extends StepSchema, B, A>(props: StepBodyProps<S, B, A>) {
  const exerciseData = createMemo(() => resolveData<TypesOf<S>['dataInput']>(props))
  const place = useStepPlace(props)
  const skill = useSkill(props)
  useRecording(props, place, skill)
  const exerciseContext = useExerciseContext()
  const storage = useContext(AnswerStorage)
  const { raw: rawOptions, options } = useStepOptions(props, exerciseData)
  const saved = useSavedStep(props, place, exerciseData)
  const { step } = saved
  const canSubmit = createMemo(
    () =>
      !options().readOnly && (!step.submitted || (!step.correct && options().allowResubmissions)),
  )
  const draft = useDraft(props, saved, canSubmit)
  const turns = usePreviewTurns(() => props.kind)
  const { preview } = turns
  const { status, graded, failed, submit } = useSubmission(props, {
    place,
    saved,
    draft,
    options,
    canSubmit,
    skill,
    exerciseContext,
    inPreview: preview !== null,
  })

  const [form, setForm] = createSignal<HTMLFormElement | null>(null)
  // A step saves itself once seen; a preview's steps save nothing, and play their turns as soon as their form is there.
  const visible = preview ? () => form() !== null : createIsVisible(form)
  useSaveWhenSeen({ visible, saved, turns, submit })

  const { canReset, resetting, reset } = useReset({
    place,
    saved,
    options,
    canSubmit,
    exerciseContext,
  })
  const watchStats = useStats({ place, exerciseContext })
  const gradeSaved = createGradeSaved(props, place, exerciseData)
  // Read once: a step's values never change, and `createStep` compiled them already.
  const compute = untrack(() => props.compiled ?? (props.compute && compileValues(props.compute)))
  const { asked, answered, marks } = useComputed(props, compute, saved)
  const { helped, askHelp } = useHelp({
    place,
    saved,
    exerciseContext,
    skill,
    identify: () => ({ stepName: props.name, version: currentVersion(props.migrations) }),
  })
  usePlayTurns({
    turns,
    // After what the step computes once asked, such as choices that the turn may name.
    ready: () => visible() && asked() !== undefined && canSubmit(),
    inputs: () => props.schema.inputs,
    form,
    draft: draft.state,
    hasHelp: () => props.help !== undefined,
    askHelp,
    submit,
    kind: () => props.kind,
  })

  const verdict = createMemo(() =>
    step.submitted && options().showFeedback && step.correct !== undefined
      ? step.correct
        ? 'correct'
        : 'wrong'
      : undefined,
  )
  const stepState = () => (canSubmit() ? 'awaiting' : (verdict() ?? 'answered'))
  const boundary = {
    stepContext: place.stepContext,
    rawOptions,
    options,
    correct: () => step.correct,
    marks,
  }
  /** The same question again, as `feedback` asks it (`ctx.Self`), remembering this answer. */
  const Self = (
    attrs: Partial<StepConfig<S, B, A>> & { data?: TypesOf<S>['dataInput']; note?: string },
  ) => (
    <ExerciseOptions depth={options().depth}>
      <StepWithInternals
        {...omit(props, 'data', 'generate')}
        {...omit(attrs, 'note', 'data')}
        // As read, unless given: a schema reads what it produced, as a step's data passed on to another step.
        data={attrs.data ?? saved.data()}
        attempts={[
          ...(props.attempts ?? []),
          { inputs: saved.answer(), correct: step.correct ?? false, note: attrs.note },
        ]}
      />
    </ExerciseOptions>
  )
  const Prompt = dynamic(() => props.prompt)
  const Feedback = dynamic(() => props.feedback)
  const Help = dynamic(() => props.help)

  let anchor: HTMLDivElement | undefined
  useScrollWhenLinked(place.ownId, () => anchor)

  return (
    <div
      ref={anchor}
      id={place.anchor()}
      class={cn('not-prose my-4 scroll-mt-4', props.class)}
      data-step={props.kind}
    >
      {/* Hovering the step or its tools shows its tools (`toolClass`), not those of the steps in its feedback. */}
      <div class="group/step">
        <StepBoundary step={boundary} fallback={<ExercisePlaceholder />}>
          <Form
            class={[
              'relative mb-4 rounded-2xl border-l-4 p-5 pl-6 ring-1 transition-shadow',
              // The step awaiting an answer stands out from those answered above it,
              // and an answered one says by its border and its icon whether it was right:
              // green and red mean that alone, never the coach's messages nor the button to submit.
              stateClass[stepState()],
              {
                'ml-6': options().depth === 1,
                'ml-12': options().depth === 2,
                'ml-18': options().depth === 3,
              },
            ]}
            readOnly={!canSubmit()}
            data-graded={graded()}
            ref={setForm}
            onSubmit={(e) => {
              e.preventDefault()
              // A field may write its value and submit in one handler, as on Enter: the draft shows that write once flushed.
              flush()
              draft.leaveAll()
              submit(draft.state)
            }}
          >
            <Show when={!canSubmit() && verdict()}>{(v) => <VerdictBadge verdict={v()} />}</Show>
            <div class="grow">
              <Prompt
                data={saved.data()}
                computed={asked()}
                fields={draft.fields()}
                Attempt={Attempt}
                draft={draft.promptState}
                bind={draft.bind}
              />
              {/* Its own boundary: checks that ask the CAS run as the student types, around the fields. */}
              <Loading>
                <Show when={canSubmit() && !resetting()}>
                  <CheckMessages messages={draft.messages()} />
                </Show>
                {/* A check's message takes its place; with a field left empty, it waits, disabled. */}
                <Show when={canSubmit() && !resetting() && draft.messages().length === 0}>
                  <Show when={failed() && status() === 'ready'}>
                    <SubmissionFailed />
                  </Show>
                  <SubmitButton
                    status={status()}
                    disabled={status() !== 'ready' || draft.isChecking() || !draft.isValid()}
                  />
                </Show>
              </Loading>
              <Show when={canSubmit() && !resetting() && props.help && !helped()}>
                <HelpButton onClick={() => void askHelp()} />
              </Show>
              {/* Only on the step awaiting an answer, not on those answered above it. */}
              <Show when={canSubmit() && options().video}>
                {(src) => <StepVideo src={src()} />}
              </Show>
            </div>
          </Form>
        </StepBoundary>
        {/* Outside the form, whose fields can't hold another step's. */}
        {/* Its answers are kept in memory: `recordHelp` saved that the student asked for it. */}
        <Show when={helped() && canSubmit()}>
          <PreviewContext
            value={{
              context: createMemoryContext(),
              next: () => preview?.next(),
              take: (turn) => preview?.take(turn) ?? false,
            }}
          >
            <StepBoundary step={boundary} offset={1}>
              <Help data={saved.data()} computed={asked()} />
            </StepBoundary>
          </PreviewContext>
        </Show>
        {/* Before the feedback, whose steps have tools of their own: under the step they act on. */}
        <div class="-mt-2 flex flex-wrap gap-1 px-2">
          <Show when={canReset()}>
            <button class={toolClass} onClick={reset}>
              Recommencer l'exercice
            </button>
          </Show>
          <Show when={!preview && !storage}>
            <GradingTools
              step={place.stepContext()}
              scope={{
                ...place.sequenceContext(),
                position: place.stepContext().position,
                // In a generated sequence, each student meets a question at a position of their own.
                sequencePosition: place.stepContext().generated
                  ? null
                  : place.stepContext().sequencePosition,
              }}
              submitted={step.submitted}
              showFeedback={options().showFeedback}
              grade={gradeSaved}
            />
          </Show>
          <Show when={watchStats()}>
            {(watch) => (
              <ExerciseStats
                watch={() => {
                  const { position, ...sequencePlace } = place.stepContext()
                  return watch()(sequencePlace)
                }}
              />
            )}
          </Show>
        </div>
      </div>
      <Show when={step.submitted && options().showFeedback}>
        <StepBoundary step={boundary} loading="Chargement du feedback" offset={1}>
          <Feedback
            data={saved.data()}
            computed={answered()}
            inputs={saved.answer()}
            correct={step.correct ?? false}
            computeFor={(inputs) => computeAnswered({ compiled: compute }, saved.data(), inputs)}
            attempts={props.attempts ?? []}
            Self={Self}
            next={
              <Next<S, B, A>
                data={saved.data()}
                inputs={saved.answer()}
                computed={answered()}
                neededHelp={(props.attempts ?? []).length > 0 || !step.correct}
              >
                {props.children}
              </Next>
            }
          />
          <ExerciseOptions depth={options().depth}>
            <Show when={step.correct}>
              <Next<S, B, A>
                data={saved.data()}
                inputs={saved.answer()}
                computed={answered()}
                neededHelp={(props.attempts ?? []).length > 0 || !step.correct}
              >
                {props.children}
              </Next>
            </Show>
          </ExerciseOptions>
        </StepBoundary>
      </Show>
    </div>
  )
}
