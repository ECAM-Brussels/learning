import {
  Attempt,
  Boundary,
  ClientOnly,
  cn,
  ErrorFallback,
  FeedbackContext,
  Form,
  MathField,
  PageRecorder,
  QuantityField,
  VectorField,
} from '@learning/components'
import { isWithin, type SkillId } from '@learning/skills'
import { revalidate, useLocation } from '@solidjs/router'
import { dynamic, type JSX } from '@solidjs/web'
import { mapValues, noop, throttle } from 'es-toolkit'
import {
  action,
  affects,
  createEffect,
  createMemo,
  createOptimistic,
  createOptimisticStore,
  createSignal,
  createStore,
  Errored,
  flush,
  For,
  isPending,
  Loading,
  Match,
  omit,
  onSettled,
  refresh,
  Show,
  snapshot,
  Switch,
  until,
  untrack,
  useContext,
  type ComponentProps,
} from 'solid-js'
import * as v from 'valibot'
import { getUser } from '../auth'
import { hasPermissions } from '../permissions'
import { createIsVisible } from '../visibility'
import { exerciseAnchor, SkillContext, StepContext, useScrollWhenLinked } from './context'
import local, { readSequence } from './context.local'
import remote, { fetchSequence as fetchRemoteSequence } from './context.remote'
import { computeAnswered, gradeAnswer, settleVerdicts } from './grade'
import { GradingTools, toolClass, type GradeSaved } from './grading'
import { ExerciseOptions, Options, OptionsContext } from './options'
import { ExercisePlaceholder } from './placeholder'
import {
  createMemoryContext,
  PreviewContext,
  waitForTurnAnswer,
  type PreviewAction,
} from './preview'
import { getMyMastery, getMyProgress } from './progress.remote'
import { answerRecorder, kinds } from './registry'
import { CustomSchemas } from './schemas'
import {
  isAsync,
  issueMessages,
  isUnchecked,
  NewAnswerSchema,
  safeParseAnswer,
  ShapeSchema,
  StoredStep,
  type InferShape,
  type RawShape,
} from './shape'
import { ExerciseStats } from './stats'
import type { MaybeAsync, Merge, Nothing, Solution, StepProps, StepSchema } from './stepProps'
import type { Exercise } from './turns'
import { StepVideo } from './video'

/** The field an input is entered in, from its schema or the one its pipe starts with. */
function fieldKind(schema: RawShape[string]): 'expr' | 'quantity' | 'vector2' | 'vector3' | 'text' {
  if (typeof schema === 'string') return fieldKind(CustomSchemas[schema])
  if (schema === CustomSchemas.expr) return 'expr'
  if (schema === CustomSchemas.quantity) return 'quantity'
  if (schema === CustomSchemas.vector2) return 'vector2'
  if (schema === CustomSchemas.vector3) return 'vector3'
  const base =
    typeof schema === 'object' ? (schema as { pipe?: readonly unknown[] }).pipe?.[0] : undefined
  return base ? fieldKind(base as RawShape[string]) : 'text'
}

/**
 * What a field shows of a saved answer: the form it was saved in, such as the LaTeX of an
 * expression or a quantity, rather than the object its schema reads it into.
 */
function savedForm(value: unknown): string {
  if (value === undefined || value === null) return ''
  const saved: unknown = JSON.parse(JSON.stringify(value))
  return typeof saved === 'string' ? saved : JSON.stringify(saved)
}

function useExerciseContext() {
  const preview = useContext(PreviewContext)
  if (preview) return () => preview.context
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
  // The body's effects are owned here, outside the step's own boundaries:
  // without this one, an error they read, such as a missing id, would replace the whole page.
  // Steps render in the browser only: what they compute, CAS expressions included, can't be sent from the server.
  // In a page, each waits until it nears the screen, so that a long page shows before all its exercises have rendered.
  const inherited = useContext(StepContext)
  const anchor = () => (!inherited && props.id ? exerciseAnchor(props.id) : undefined)
  return (
    <ClientOnly fallback={<ExercisePlaceholder />} whenNear id={anchor()}>
      <Errored fallback={(err) => <ErrorFallback error={err()} />}>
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

function StepBody<S extends StepSchema, B, A>(
  props: StepProps<S, B, A> & { id?: string; solution?: Solution<S> },
) {
  /**
   * Retrieve data from the source of truth (localStorage or database),
   * merge it with the props, and validate.
   *
   * We need to be careful here,
   * as some props are static and not serializable,
   * therefore the source of truth should be layered on top of the supplied props.
   */
  type Data = InferShape<NoInfer<S>['data']>
  const exerciseData = createMemo((): MaybeAsync<Data> => {
    const data = props.data
    // The data's own type could be a function too, for all the compiler knows.
    return typeof data === 'function' ? (data as () => MaybeAsync<Data>)() : data
  })

  /**
   * Context information. Aims to answer the following questions:
   *
   * - How to fetch or save?
   * - Is this an exercise (starting step) or a subsequent step?
   */
  const inherited = useContext(StepContext)
  const slot = untrack(() => inherited?.().claim?.())
  const preview = useContext(PreviewContext)
  // A preview's steps save nothing, so they aren't exercises of the page.
  const recorder = preview ? null : useContext(PageRecorder)
  untrack(() => {
    if (!inherited && props.id) recorder?.sequence({ id: props.id, exercises: 1 })
  })
  const exerciseContext = useExerciseContext()
  const sequenceContext = createMemo(() => {
    const sequenceId = props.id ?? inherited?.().sequenceId
    // Answers are saved under the page and this id: steps without one would share, and overwrite, each other's.
    if (!sequenceId) {
      throw new Error(
        'An exercise needs an id, given to it or to the Sequence around it, to save its answers',
      )
    }
    return { url: useLocation().pathname, sequenceId }
  })
  const stepContext = createMemo(() => ({
    ...sequenceContext(),
    sequencePosition: slot ?? inherited?.().sequencePosition ?? 0,
    position: inherited?.().position ?? 0,
    generated: props.id === undefined && (inherited?.().generated ?? false),
  }))
  const optionsCtx = useContext(OptionsContext)
  const contextSkill = useContext(SkillContext)
  async function findSkill(data: InferShape<S['data'], 'output'>) {
    const skill = props.skill
    if (typeof skill === 'string') return skill
    let found: SkillId | undefined
    try {
      found = await skill?.(data)
    } catch (error) {
      // An answer is saved without its skill rather than not at all, for instance while SymAPI is down.
      console.error('Could not find the skill of a step', error)
    }
    return withinContext(found)
  }
  const withinContext = (found: SkillId | undefined) =>
    !contextSkill || (found && isWithin(found, contextSkill)) ? found : contextSkill
  untrack(() => {
    const sequenceId = inherited ? inherited().sequenceId : props.id
    if (!recorder?.step || !sequenceId || (inherited && slot === undefined)) return
    let skill: SkillId | undefined
    if (typeof props.skill === 'string') skill = props.skill
    else {
      // What the CAS finds is left out: the list of exercises can't depend on whether SymAPI is running.
      const found =
        props.skill && typeof props.data !== 'function'
          ? props.skill(v.parse(ShapeSchema(props.schema.data as S['data']), props.data))
          : undefined
      if (found instanceof Promise) found.catch(noop)
      skill = withinContext(found instanceof Promise ? undefined : found)
    }
    recorder.step({ sequenceId, position: slot ?? 0, skill })
  })
  untrack(() => {
    const solution = props.solution
    if (!solution || !recorder?.solution) return
    const { sequenceId, sequencePosition, position } = stepContext()
    const data = async () => {
      const data = props.data
      return typeof data === 'function' ? await (data as () => MaybeAsync<Data>)() : data
    }
    recorder.solution({
      sequenceId,
      sequencePosition,
      position,
      grade: async () => gradeAnswer(props, { data: await data(), state: solution }),
      saved: async () => ({ data: await data(), state: solution }),
    })
  })
  // Async only when the options are a function of the data: options are refreshed every second,
  // and each refresh would otherwise start, and abandon, a flight in every step.
  const rawOptions = createMemo(() => {
    const inherited = optionsCtx()
    const opts = props.options
    if (typeof opts !== 'function') return { ...inherited, ...opts }
    const data = exerciseData()
    return Promise.resolve(opts(data)).then((computed) => ({ ...inherited, ...computed }))
  })
  const options = createMemo(() => v.parse(Options, rawOptions()))
  onSettled(() => {
    const interval = setInterval(() => {
      void refresh(options)
    }, 1000)
    return () => clearInterval(interval)
  })

  const schema = () =>
    StoredStep(props.schema.data as S['data'], props.schema.inputs as S['inputs'])
  const all = createMemo(
    async () => {
      const seq = sequenceContext()
      if (preview) return preview.context.fetchSequence(seq)
      const remoteSequence = fetchRemoteSequence(seq)
      const localSequence = local.fetchSequence(seq)
      return (await remoteSequence) ?? { ...(await localSequence), ...readSequence(seq) }
    },
    { name: 'all' },
  )
  const fetched = createMemo(
    () => all()[stepContext().sequencePosition]?.[stepContext().position] ?? null,
  )
  const isGenerated = () =>
    typeof props.data === 'function' || (stepContext().generated && stepContext().position === 0)
  const parseStored = () =>
    v.parse(schema(), {
      state: {},
      ...(fetched() ?? {}),
      data: {
        ...exerciseData(),
        // Static data comes from the source code, which may have been edited since it was saved
        ...(isGenerated() ? fetched()?.data : {}),
      },
    })
  const [step, setStep] = createOptimisticStore(parseStored, {} as never)
  /**
   * The step as saved, parsed apart from the store: its data and answer are what `prompt`, `grade` and `feedback` receive,
   * plain objects rather than the store's proxies,
   * which can't be read after an `await` while the step is refetched, and left formulas empty.
   */
  const stored = createMemo(parseStored, {
    name: 'step-stored',
    // Each refetch, after any step of the page is saved, parses new objects:
    // the same content keeps the previous ones, so that what `feedback` computes from them doesn't run again.
    equals: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  })
  /**
   * Data written in the source, parsed without waiting for the saved answer, which only generated data comes from:
   * the prompt, and what it asks the CAS, then start while the answer is fetched.
   */
  const sourceData = createMemo<ReturnType<typeof stored>['data']>(
    () => v.parse(schema().entries.data, exerciseData()),
    { name: 'step-source-data', equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  )
  const data = () => (isGenerated() ? stored().data : sourceData())
  const saved = () => stored().state

  createEffect(
    () => [all(), stepContext().sequencePosition, props.onChange] as const,
    ([all, sequencePosition, onChange]) => {
      onChange?.(all[sequencePosition] ?? {})
    },
  )

  /**
   * Draft state, edited by the user prior to submission.
   *
   * This should use primitive values only (e.g. latex instead of `expr` objects),
   * as this will be consumed by input components
   */
  const [state, setState] = createStore<Partial<InferShape<S['inputs']>>>(
    () => ({
      // From the store, which only changes what changed: a new object at each refetch
      // would reset the draft, and lose what the student is typing.
      ...props.initialState?.(snapshot(step.data)),
      ...(JSON.parse(JSON.stringify(step.state)) as typeof step.state),
    }),
    {} as never,
  )
  const newAnswer = () => NewAnswerSchema(props.schema.inputs)
  const validation = createMemo(
    () => {
      // A copy, read before parsing: async checks run after an await, where the store isn't tracked.
      const draft: unknown = JSON.parse(JSON.stringify(state))
      return safeParseAnswer(newAnswer(), draft)
    },
    { name: 'step-validation' },
  )
  const isValid = () => validation().success

  const canSubmit = createMemo(
    () =>
      !options().readOnly && (!step.submitted || (!step.correct && options().allowResubmissions)),
  )
  const [status, setStatus] = createOptimistic<'ready' | 'grading' | 'submitting'>('ready')
  /** How many answers were graded and saved here, marked on the form for tests (`converse`). */
  const [graded, setGraded] = createSignal(0, { name: 'step-graded' })
  /**
   * Handle submissions
   *
   * - Merge the draft state with the saved state
   * - Grade the exercise
   * - Remove unserializable props
   * - Save and refresh state
   */
  const submit = throttle(
    action(async function* (newState: Partial<InferShape<S['inputs']>>) {
      if (!canSubmit()) return
      // Read before the first await, where the store can't be read, and from the store rather than `data()`:
      // a step saved as soon as it is seen may still be loading, which `data()` would wait for.
      const before = snapshot(step)
      const stepData = before.data
      const compute = props.compute
      const parsed = await safeParseAnswer(newAnswer(), newState)
      if (!parsed.success) {
        // The checks' messages already tell the student why, but not the author of a preview,
        // unless a check couldn't run, whose error is logged already.
        const unchecked = parsed.issues.every(isUnchecked)
        if (preview && !unchecked) {
          console.error(
            'A preview answer is refused',
            newState,
            parsed.issues.map((issue) => issue.message),
          )
        }
        return
      }
      const state = parsed.output as typeof step.state
      const submitted = Object.keys(state).length > 0
      let correct: boolean | undefined = undefined
      if (submitted) {
        setStatus('grading')
        affects(step, 'submitted')
        const result = props.grade({
          data: stepData,
          inputs: state,
          computed: await computeAnswered(compute, stepData, state),
        })
        correct = (await settleVerdicts(result)).correct
        setStatus('submitting')
      }
      const skill = await findSkill(stepData)
      const payload = { ...before, state, submitted, correct, skill }
      const saved = JSON.parse(JSON.stringify(payload)) as typeof payload
      yield exerciseContext().saveStep(stepContext(), saved, options())
      const self = props.kind ? kinds.get(props.kind) : undefined
      if (submitted && self) answerRecorder.current?.(self, saved)
      revalidate([
        exerciseContext().fetchSequence.keyFor(sequenceContext()),
        exerciseContext().getProgress.keyFor(sequenceContext()),
        // An empty save, as on opening the step, changes no one's progress.
        ...(submitted ? [getMyProgress.key, getMyMastery.key] : []),
      ])
      setGraded((n) => n + 1)
    }),
    1000,
  )

  /**
   * Grade a saved answer, of any student, as this step now would, for a regrade.
   * The question is the saved one, except for an exercise written in the page,
   * whose data comes from the source, as when the student sees it, so that a fix to it applies.
   */
  const gradeSaved: GradeSaved = async (saved) => {
    const ctx = stepContext()
    const savedQuestion = typeof props.data === 'function' || ctx.generated || ctx.position > 0
    return gradeAnswer(props, {
      data: { ...exerciseData(), ...(savedQuestion ? (saved.data as object) : {}) },
      state: saved.state,
    })
  }

  /**
   * Save on load
   */
  const [form, setForm] = createSignal<HTMLFormElement | null>(null)
  // A step saves itself once seen, so that opening a page doesn't save all its questions at once;
  // a preview's steps save nothing, and play their turns as soon as their form is there.
  const visible = preview ? () => form() !== null : createIsVisible(form)
  /** Whether this step took a preview's answer that isn't graded yet, which an empty save would replace. */
  let answering = false
  // By its config: in development, hot reloading wraps the step a page imports in a proxy of its own.
  const isMine = (turn: PreviewAction | undefined) =>
    turn !== undefined &&
    turn.exercise.config === (kinds.get(props.kind ?? '') as Partial<Exercise> | undefined)?.config
  createEffect(
    () => [visible(), step.submitted, fetched(), isMine(preview?.next())] as const,
    ([isVisible, submitted, fetched, turnIsMine]) => {
      // A turn that is this step's is submitted by the next effect, rather than an empty answer before it.
      if (submitted) answering = false
      if (isVisible && fetched === null && !submitted && !turnIsMine && !answering) {
        // The submission reads the step and its options as they are now, once.
        untrack(() => submit({}))
      }
    },
  )
  /**
   * The permissions, apart from what decides whether they matter, and asked only once it does (lazy):
   * an async memo reading a memo that waits on the options' makes Solid's dev build take it for
   * a read after its await, and error.
   */
  const canDeleteOwn = createMemo(async () => hasPermissions(['exercise:deleteOwn']), {
    name: 'step-can-delete-own',
    lazy: true,
  })
  const canReadStats = createMemo(async () => hasPermissions(['exercise:read']), {
    name: 'step-can-read-stats',
    lazy: true,
  })
  const canReset = createMemo(
    () =>
      !canSubmit() &&
      !options().readOnly &&
      stepContext().position === 0 &&
      step.submitted &&
      options().allowResets &&
      canDeleteOwn(),
    { name: 'step-can-reset' },
  )
  const watchStats = createMemo(
    () => {
      const watch = exerciseContext().watchStats
      if (!watch || stepContext().position !== 0) return null
      return canReadStats() ? watch : null
    },
    { name: 'step-watch-stats' },
  )
  const [resetting, setResetting] = createOptimistic(false)
  /**
   * Handle resetting the whole exercise
   */
  const reset = action(async function* () {
    if (!canReset()) return
    setResetting(true)
    // Starting again starts from an empty answer, keeping the data, which a generated question was drawn from.
    setStep((s) => {
      s.state = {} as typeof s.state
      s.submitted = false
      s.correct = undefined
    })
    const { position, ...ctx } = stepContext()
    yield exerciseContext().reset(ctx, options())
    revalidate([
      exerciseContext().fetchSequence.keyFor(sequenceContext()),
      exerciseContext().getProgress.keyFor(sequenceContext()),
      getMyProgress.key,
      getMyMastery.key,
    ])
  })

  const StepBoundary = (props: {
    fallback?: JSX.Element
    children?: JSX.Element
    offset?: number
  }) => (
    <StepContext
      value={() => ({ ...stepContext(), position: stepContext().position + (props.offset ?? 0) })}
    >
      <OptionsContext
        value={() => ({
          ...rawOptions(),
          // Some options need to be overriden or can't be inherited
          depth: options().depth + (props.offset ?? 0),
          video: null,
          ...(options().allowResubmissions && step.correct === false
            ? { allowResubmissions: false, readOnly: true }
            : {}),
        })}
      >
        <FeedbackContext
          value={{
            get correct() {
              return options().showFeedback ? step.correct : undefined
            },
            mark: (field) => {
              if (!options().showFeedback || step.correct === undefined) return undefined
              return marks()?.[field] ?? step.correct
            },
          }}
        >
          <SkillContext value={null}>
            <Boundary fallback={props.fallback}>{props.children}</Boundary>
          </SkillContext>
        </FeedbackContext>
      </OptionsContext>
    </StepContext>
  )

  const fields = createMemo(() =>
    mapValues(props.schema.inputs as S['inputs'], (schema, name) => {
      const kind = fieldKind(schema)
      const Field = dynamic(() =>
        kind === 'expr'
          ? MathField
          : kind === 'quantity'
            ? QuantityField
            : kind === 'vector2' || kind === 'vector3'
              ? VectorField
              : 'input',
      )
      return (
        <Boundary>
          <Field
            dimension={kind === 'vector2' ? 2 : kind === 'vector3' ? 3 : undefined}
            class="rounded-md border border-slate-300 bg-white"
            name={name}
            value={savedForm(saved()[name])}
            onInput={(e: { currentTarget: { value: string } }) => {
              setState((s) => {
                s[name] = e.currentTarget.value as (typeof s)[typeof name]
              })
            }}
            readonly={!canSubmit()}
          />
        </Boundary>
      )
    }),
  )

  const promptState = {
    get saved() {
      return saved()
    },
    get current() {
      return state
    },
    set: (key, value) => {
      setState((s) => {
        s[key] = value instanceof Function ? value(s[key]) : value
      })
    },
    get correct() {
      return step.correct
    },
    get readOnly() {
      return !canSubmit()
    },
  } satisfies ComponentProps<typeof props.prompt>['state']

  const Self = (attrs: Partial<StepProps<S, B, A>> & { note?: string }) => {
    const attempts = () =>
      [
        ...(props.attempts ?? []),
        { inputs: saved(), correct: step.correct ?? false, note: attrs.note },
      ] as StepProps<S, B, A>['attempts']
    return (
      <ExerciseOptions depth={options().depth}>
        <Step {...props} data={data()} {...omit(attrs, 'note')} attempts={attempts()} />
      </ExerciseOptions>
    )
  }

  const Next = (attrs: { children: typeof props.children }) => (
    <Show
      when={typeof attrs.children === 'function' && attrs.children}
      fallback={<>{attrs.children}</>}
    >
      {(next) => {
        const NextComponent = dynamic(() => next())
        return <NextComponent data={data()} inputs={saved()} />
      }}
    </Show>
  )

  const Prompt = dynamic(() => props.prompt)
  const Feedback = dynamic(() => props.feedback)
  const Help = dynamic(() => props.help)
  const asked = createMemo(() => props.compute?.asked?.({ data: data() }) ?? ({} as B), {
    name: 'step-asked',
  })
  const answered = createMemo(
    () => {
      const found = asked()
      const compute = props.compute?.answered
      if (!compute || !stored().submitted) return found as Merge<B, A>
      return Promise.resolve(compute({ ...found, data: data(), inputs: saved() })).then((more) => ({
        ...found,
        ...more,
      }))
    },
    { name: 'step-answered' },
  )
  /**
   * The mark of each input of the saved answer, when `grade` gives one for each:
   * graded again from what is saved, so that it shows after a reload too,
   * and only when an `Attempt` asks for one.
   */
  const marks = createMemo(
    async (): Promise<Record<string, boolean> | undefined> => {
      const [stepData, state, found] = [data(), saved(), answered()]
      if (!stored().submitted || step.correct === undefined) return undefined
      return (await settleVerdicts(props.grade({ data: stepData, inputs: state, computed: found })))
        .marks
    },
    { name: 'step-marks', lazy: true },
  )
  const [helped, setHelped] = createSignal(false, { name: 'step-helped' })
  const askHelp = async () => {
    setHelped(true)
    const before = snapshot(step)
    const skill = await findSkill(before.data)
    await exerciseContext().recordHelp?.(stepContext(), { data: before.data, skill })
  }

  // A preview's turn that names this step: it takes it once it can take an answer, saved or not,
  // and one answer at a time, which it submits once the page shows what the answer names.
  createEffect(
    () => {
      const next = preview?.next()
      // After what the step computes once asked, such as choices that the turn may name.
      return visible() && asked() !== undefined && canSubmit() && isMine(next) ? next : undefined
    },
    (turn) => {
      if (!turn || (turn.word === 'answers' && answering) || !preview!.take(turn)) return
      untrack(() => {
        if (turn.word === 'asksHelp') {
          if (props.help) void askHelp()
          else console.error('A preview asks for help a step without any', props.kind)
        } else {
          answering = true
          // Once the page shows the choices it names, which may come after the step settles.
          void waitForTurnAnswer(turn.answer, props.schema.inputs, form()).then(
            ({ values, ticks, unknown }) => {
              if (unknown.length > 0) {
                const choices = Array.from(form()?.querySelectorAll('input[data-choice]') ?? [])
                return console.error(
                  'A preview answer names no choice',
                  unknown,
                  choices.map((choice) => choice.closest('label')?.textContent),
                )
              }
              for (const tick of ticks) if (!tick.checked) tick.click()
              // What a tick stores is the step's own: once its draft shows it,
              // which waits for the step's async checks, as SymAPI's under load.
              const ticked = ticks
                .map((tick) => tick.dataset.field ?? '')
                .filter((field) => !(field in values))
              const draft = state as Record<string, unknown>
              void until(() => ticked.every((field) => draft[field] !== undefined), {
                timeout: 10_000,
              }).then(
                () => submit({ ...snapshot(state), ...values }),
                () => console.error('A preview tick was never stored', ticked),
              )
            },
          )
        }
      })
    },
  )

  let anchor: HTMLDivElement | undefined
  useScrollWhenLinked(
    () => (inherited ? undefined : props.id),
    () => anchor,
  )

  return (
    <div
      ref={anchor}
      id={!inherited && props.id ? exerciseAnchor(props.id) : undefined}
      class={cn('not-prose my-4 scroll-mt-4', props.class)}
      data-step={props.kind}
    >
      {/* Hovering the step or its tools shows its tools (`toolClass`), not those of the steps in its feedback. */}
      <div class="group/step">
        <StepBoundary fallback="Chargement de l'exercice...">
          <Form
            class={[
              'mb-4 rounded-2xl p-5 ring-1 transition-shadow',
              // The step awaiting an answer stands out from those answered above it.
              canSubmit()
                ? 'bg-white shadow-md ring-sky-200'
                : 'bg-slate-50 shadow-sm ring-slate-200',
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
              submit(state)
            }}
          >
            <div class="grow">
              <Prompt
                data={data()}
                computed={asked()}
                inputs={fields()}
                Attempt={Attempt}
                state={promptState}
              />
              {/* Its own boundary: checks that ask the CAS run as the student types, around the fields. */}
              <Loading>
                <Show when={canSubmit() && !resetting()}>
                  <For each={issueMessages(validation().issues)}>
                    {(message) => (
                      <p
                        class="mx-auto my-3 w-fit rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-900 ring-1 ring-amber-200"
                        data-check-message
                      >
                        {message}
                      </p>
                    )}
                  </For>
                </Show>
                <Show when={canSubmit() && !resetting() && isValid()}>
                  <div class="mt-4 flex justify-center">
                    <button
                      class="cursor-pointer rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                      disabled={
                        status() !== 'ready' || (isAsync(newAnswer()) && isPending(validation))
                      }
                    >
                      <Switch fallback="Soumettre">
                        <Match when={status() === 'grading'}>Correction en cours...</Match>
                        <Match when={status() === 'submitting'}>Soumission en cours...</Match>
                      </Switch>
                    </button>
                  </div>
                </Show>
              </Loading>
              <Show when={canSubmit() && !resetting() && props.help && !helped()}>
                <div class="mt-3 flex justify-center">
                  <button
                    type="button"
                    class="cursor-pointer rounded-lg px-3 py-1 text-sm text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                    onClick={() => void askHelp()}
                  >
                    Aide
                  </button>
                </div>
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
            <StepBoundary offset={1}>
              <Help data={data()} computed={asked()} />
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
          <Show when={!preview}>
            <GradingTools
              step={stepContext()}
              scope={{
                ...sequenceContext(),
                position: stepContext().position,
                // In a generated sequence, each student meets a question at a position of their own.
                sequencePosition: stepContext().generated ? null : stepContext().sequencePosition,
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
                  const { position, ...ctx } = stepContext()
                  return watch()(ctx)
                }}
              />
            )}
          </Show>
        </div>
      </div>
      <Show when={step.submitted && options().showFeedback}>
        <StepBoundary fallback="Chargement du feedback..." offset={1}>
          <Feedback
            data={data()}
            computed={answered()}
            inputs={saved()}
            correct={step.correct ?? false}
            attempts={props.attempts ?? []}
            Self={Self}
            next={<Next>{props.children}</Next>}
          />
          <ExerciseOptions depth={options().depth}>
            <Show when={step.correct}>
              <Next>{props.children}</Next>
            </Show>
          </ExerciseOptions>
        </StepBoundary>
      </Show>
    </div>
  )
}
