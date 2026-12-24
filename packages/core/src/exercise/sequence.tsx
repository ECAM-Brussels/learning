import { Boundary, ClientOnly, PageRecorder, Pagination, Scope } from '@learning/components'
import { useLocation } from '@solidjs/router'
import { dynamic, type JSX } from '@solidjs/web'
import { range } from 'es-toolkit'
import {
  createMemo,
  onSettled,
  refresh,
  Show,
  untrack,
  useContext,
  type Accessor,
  type Component,
} from 'solid-js'
import * as v from 'valibot'
import { hasPermissions } from '../permissions'
import {
  AnswerStorage,
  exerciseAnchor,
  StepContext,
  useScrollWhenLinked,
  type SequenceKey,
  type SequenceProgress,
} from './context'
import { getStats as getRemoteStats } from './context.remote'
import { Options, OptionsContext } from './options'
import { ExercisePlaceholder } from './placeholder'
import { fetchSavedSequence, fetchSequenceProgress } from './sequenceAnswers'
import { SequenceStats } from './stats'

/** What a sequence gives the function or component that makes each of its exercises. */
type NextProps = {
  position: number
  progress: SequenceProgress
  /**
   * The data saved for this position, if it was already generated.
   * Use it to choose which exercise to restore, since the saved data only reaches the step once it is rendered.
   */
  saved: unknown
}

/** Exercises written in advance. */
type WrittenExercises = { children: JSX.Element }
/** Each exercise made in turn by a component. */
type MadeExercises = { next: Component<NextProps> }
/** Each exercise's data drawn in turn, for `exercise` to ask. */
type DrawnExercises<T extends object> = {
  exercise: Component<T>
  next: (props: NextProps) => Promise<T> | T
}

type SequenceProps<T extends object> = { id: string; options?: Options } & (
  WrittenExercises | MadeExercises | DrawnExercises<T>
)

/**
 * A series of exercises, shown one page at a time, with a bar of each exercise's progress.
 * `id` names the series on its page, to save its answers:
 * its exercises need no `id` of their own.
 * Teachers see the progress of every student in it.
 *
 * There are two ways to give its exercises:
 *
 * 1. as children, written in advance;
 * 2. with `next`, a component that makes each exercise in turn,
 *    from the position, the progress and the saved data of the series;
 *    or a function giving only the exercise's data, the exercise being `exercise`.
 *
 * `options` apply to every exercise of the series.
 * It renders in the browser only, as its steps do (see `Step`).
 *
 * @example
 * <Sequence id="predefined">
 *   <Factor expr="x^2 - 5x + 6" />
 *   <Factor expr="x^2 - 3x + 2" />
 *   <Factor expr="x^2 - x - 6" />
 * </Sequence>
 *
 * @example
 * <Sequence
 *   id="generated"
 *   next={() => {
 *     const exercise = createMemo(() => {
 *       const x1 = sample([1, 2, 3, 4, 5, 6])
 *       const x2 = sample([1, 2, 3, 4, 5, 6])
 *       return expr(`(x - ${x1}) (x - ${x2})`).expand().latex()
 *     })
 *     return <Factor expr={exercise()} />
 *   }}
 * />
 *
 * @example
 * <Sequence
 *   id="generated"
 *   exercise={Factor}
 *   next={async () => {
 *     const x1 = sample([1, 2, 3, 4, 5, 6])
 *     const x2 = sample([1, 2, 3, 4, 5, 6])
 *     return { expr: await expr(`(x - ${x1}) (x - ${x2})`).expand().latex() }
 *   }}
 * />
 */
export function Sequence<T extends object>(props: SequenceProps<T>) {
  return (
    <ClientOnly fallback={<ExercisePlaceholder />} whenNear id={exerciseAnchor(props.id)}>
      <SequenceBody {...props} />
    </ClientOnly>
  )
}

function SequenceBody<T extends object>(props: SequenceProps<T>) {
  const optionsContext = useContext(OptionsContext)
  const rawOptions = createMemo(() => ({ ...optionsContext(), ...props.options }))
  const options = createMemo(() => v.parse(Options, rawOptions()))
  // A date given as `showFeedback` or `readOnly` takes effect once it passes: parsed again each second, it does.
  onSettled(() => {
    const interval = setInterval(() => void refresh(options), 1000)
    return () => clearInterval(interval)
  })

  const recorder = useContext(PageRecorder)
  // Read once: whether a sequence is written or generated is how its page writes it.
  untrack(() => {
    recorder?.sequence(
      'children' in props ? { id: props.id } : { id: props.id, exercises: 1, generated: true },
    )
  })
  let anchor: HTMLDivElement | undefined
  useScrollWhenLinked(
    () => props.id,
    () => anchor,
  )
  const storage = useContext(AnswerStorage)
  const location = useLocation()
  const sequence = createMemo((): SequenceKey => ({
    url: storage?.url ?? location.pathname,
    sequenceId: props.id,
  }))
  const progress = createMemo(() => fetchSequenceProgress(sequence(), storage?.context), {
    name: 'progress',
  })
  const canSeeStats = createMemo(async () => !storage && hasPermissions(['exercise:read']), {
    name: 'canSeeStats',
  })
  return (
    <OptionsContext value={rawOptions}>
      <div ref={anchor} id={exerciseAnchor(props.id)} class="scroll-mt-4">
        <Boundary fallback="Chargement des exercices...">
          {'children' in props ? (
            <WrittenPages
              sequence={sequence()}
              progress={progress()}
              showFeedback={options().showFeedback}
            >
              {props.children}
            </WrittenPages>
          ) : (
            <MadePages
              sequence={sequence}
              progress={progress}
              showFeedback={options().showFeedback}
              exercises={props}
            />
          )}
        </Boundary>
        <Boundary>
          <Show when={canSeeStats()}>
            <SequenceStats fetch={() => getRemoteStats(sequence())} />
          </Show>
        </Boundary>
      </div>
    </OptionsContext>
  )
}

/** The pages of exercises written in advance, one each: each exercise claims its position as it renders. */
function WrittenPages(props: {
  children: JSX.Element
  sequence: SequenceKey
  progress: SequenceProgress
  showFeedback: boolean
}) {
  let next = 0
  const claim = () => next++
  return (
    <StepContext value={() => ({ ...props.sequence, sequencePosition: 0, position: 0, claim })}>
      <ClaimedPages
        sequenceId={props.sequence.sequenceId}
        progress={props.progress}
        showFeedback={props.showFeedback}
        restart={() => (next = 0)}
      >
        {props.children}
      </ClaimedPages>
    </StepContext>
  )
}

/** Renders its children inside the `StepContext` that hands out their positions, starting again when they change. */
function ClaimedPages(props: {
  children: JSX.Element
  sequenceId: string
  progress: SequenceProgress
  showFeedback: boolean
  restart: () => void
}) {
  const recorder = useContext(PageRecorder)
  const pages = createMemo(
    () => {
      props.restart()
      const children = props.children
      return (Array.isArray(children) ? children : [children]).map((child) => () => child)
    },
    { name: 'sequence-children' },
  )
  onSettled(() => {
    recorder?.sequence({ id: props.sequenceId, exercises: pages().length })
  })
  return (
    <Pagination progress={props.progress} showFeedback={props.showFeedback}>
      {pages()}
    </Pagination>
  )
}

/** The pages of exercises made in turn: one per exercise answered, and the next one. */
function MadePages<T extends object>(props: {
  sequence: Accessor<SequenceKey>
  progress: Accessor<SequenceProgress>
  showFeedback: boolean
  exercises: MadeExercises | DrawnExercises<T>
}) {
  const storage = useContext(AnswerStorage)
  const savedSteps = createMemo(() => fetchSavedSequence(props.sequence(), storage?.context), {
    name: 'saved-steps',
  })
  const answered = createMemo(
    () => Object.values(props.progress()).filter((grade) => typeof grade === 'boolean').length,
  )
  /** Kept by position: a page made again when one more is answered would draw its exercise again. */
  const pages: (() => JSX.Element)[] = []
  const page = (position: number) => () => {
    const next: NextProps = {
      position,
      get progress() {
        return props.progress()
      },
      get saved() {
        return savedSteps()[position]?.[0]?.data
      },
    }
    return (
      <StepContext
        value={() => ({
          ...props.sequence(),
          sequencePosition: position,
          position: 0,
          generated: true,
        })}
      >
        <Boundary fallback="Chargement de l'exercice...">
          {'exercise' in props.exercises ? (
            <DrawnExercise exercises={props.exercises} next={next} />
          ) : (
            <MadeExercise make={props.exercises.next} next={next} />
          )}
        </Boundary>
      </StepContext>
    )
  }
  return (
    <Pagination progress={props.progress()} showFeedback={props.showFeedback}>
      {range(answered() + 1).map((position) => (pages[position] ??= page(position)))}
    </Pagination>
  )
}

/** An exercise its sequence's `next` makes. */
function MadeExercise(props: { make: Component<NextProps>; next: NextProps }) {
  const Next = dynamic(() => props.make)
  return <Next {...props.next} />
}

/** An exercise whose data its sequence's `next` draws, for `exercise` to ask. */
function DrawnExercise<T extends object>(props: { exercises: DrawnExercises<T>; next: NextProps }) {
  return (
    <Scope>
      {() => {
        const data = createMemo(() => props.exercises.next(props.next))
        const Exercise = dynamic(() => props.exercises.exercise)
        return <Exercise {...data()} />
      }}
    </Scope>
  )
}
