import type { ExerciseStatus } from '@learning/components'
import type { SkillId } from '@learning/skills'
import { useLocation, type CachedFunction } from '@solidjs/router'
import { createContext, onSettled, type Accessor } from 'solid-js'
import type { Options } from './options'
import type { StoredStep } from './storedStep'

/** A sequence, by its page and its id there. */
export type SequenceKey = { url: string; sequenceId: string }
/** An exercise of a sequence, at its position in it. */
export type ExerciseKey = SequenceKey & { sequencePosition: number }
/** A step of an exercise: 0 is the exercise, and each step its feedback asks follows. */
export type StepKey = ExerciseKey & { position: number }
/** Where a step is, and whether its sequence draws its exercises (`next`), whose saved data then comes back. */
export type StepContext = StepKey & { generated?: boolean }

/** A sequence's saved steps, by exercise, then by step. */
export type SavedSequence = Record<number, Record<number, StoredStep | null | undefined>>
/** Each exercise of a sequence: right, wrong, or answered without a grade (null). */
export type SequenceProgress = Record<number, boolean | null | undefined>

/**
 * An exercise's grade from its steps, as the server sums them up (`exercises.ts`):
 * wrong if a step is, ungraded (null) while a step is, right otherwise.
 */
export function gradeExercise(steps: readonly StoredStep[]): boolean | null {
  if (steps.some((step) => step.correct === false)) return false
  if (steps.some((step) => step.correct == null)) return null
  return true
}

export const StepContext = createContext<Accessor<StepContext & { claim?: () => number }> | null>(
  null,
)

/**
 * Where the exercises inside keep their answers, whoever is signed in, and so ask the server nothing:
 * neither the database nor the teachers' tools (statistics, regrading, reports), which read it.
 * Without it, a signed-in user's answers go to the database, a guest's to their browser.
 * `url` stands for the page's address in the answers' keys,
 * so that several documents shown at one address, as in the playground, keep their answers apart.
 *
 * @example
 * <AnswerStorage value={{ context: localAnswers, url: '/playground/abc' }}>
 *   <Factor id="factor" expr="x^2 - 1" />
 * </AnswerStorage>
 */
export type AnswerStorage = { context: ExerciseContext; url?: string }
export const AnswerStorage = createContext<AnswerStorage | null>(null)

/**
 * The skill the exercises inside practise, unless a step's own `skill` says otherwise.
 * A step whose classifier finds a skill within this one keeps its more precise answer.
 * Steps in an exercise's feedback don't inherit it: a remediation practises skills of its own.
 *
 * @example
 * <SkillContext value="algebra/factoring/common-factor">
 *   <Factor id="mise-en-evidence" expr="6x^2 + 4x" />
 * </SkillContext>
 */
export const SkillContext = createContext<SkillId | null>(null)

/** What a student did with an exercise: `todo` is opened without an answer, `started` answered without a grade. */
export function findStatus(
  exercise: { correct?: boolean | null; submitted?: boolean } | undefined,
): ExerciseStatus {
  if (!exercise?.submitted) return 'todo'
  if (exercise.correct == null) return 'started'
  return exercise.correct ? 'correct' : 'incorrect'
}

/** A student's grades in a sequence, by exercise, as its teachers see them. */
export type StudentProgress = {
  id: string
  email: string
  name: string
  progress: { i: number; correct: boolean | null }[]
}

export type ExerciseStats = {
  students: {
    id: string
    email: string
    name: string
    correct: boolean | null
    submitted: boolean
  }[]
}

/**
 * Addresses of the app's pages for teachers, which core can't know:
 * a student's profile from their id, and a course's progress by student from its address, such as `/MN1M`.
 */
export type TeacherLinks = { student: (id: string) => string; course: (course: string) => string }

export const TeacherLinks = createContext<TeacherLinks | null>(null)

export type ExerciseContext = {
  /** The answers saved in a sequence: null from the server when no one is signed in, whose answers are in their browser. */
  fetchSequence: CachedFunction<(ctx: SequenceKey) => Promise<SavedSequence | null>>
  /** The grade of each exercise of a sequence, null as `fetchSequence` is. */
  getProgress: CachedFunction<(ctx: SequenceKey) => Promise<SequenceProgress | null>>
  saveStep: (ctx: StepKey, step: StoredStep, options: Options) => Promise<void>
  reset: (ctx: ExerciseKey, options: Options) => Promise<void>
  /** Records that the student asked for a step's help; only for a signed-in student, whose mastery it counts against. */
  recordHelp?: (
    ctx: StepKey,
    step: { data: Record<string, unknown>; skill?: string; stepName?: string; version?: number },
  ) => Promise<void>
  getStats?: (ctx: SequenceKey) => Promise<StudentProgress[]>
  watchStats?: (ctx: ExerciseKey) => AsyncIterable<ExerciseStats>
}

/** The id of the element around an exercise or a sequence on its page, to link to it from elsewhere. */
export const exerciseAnchor = (sequenceId: string) => `exercise-${sequenceId}`

/**
 * Brings the exercise or sequence into view once it has loaded, when the address links to it:
 * the router scrolls to the address's hash on arrival, before the exercise is on the page,
 * and what loads above it afterwards (code outputs, figures) pushes it down,
 * so it stays in view until the reader scrolls, clicks or types, or for 10 seconds.
 */
export function useScrollWhenLinked(
  sequenceId: () => string | undefined,
  element: () => HTMLElement | undefined,
) {
  const location = useLocation()
  onSettled(() => {
    const id = sequenceId()
    const target = element()
    if (id === undefined || !target || location.hash !== `#${exerciseAnchor(id)}`) return
    const follow = () => target.scrollIntoView()
    follow()
    const observer = new ResizeObserver(follow)
    observer.observe(document.body)
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
    const stop = () => {
      observer.disconnect()
      clearTimeout(timer)
      for (const event of events) removeEventListener(event, stop)
    }
    const timer = setTimeout(stop, 10_000)
    for (const event of events) addEventListener(event, stop, { passive: true })
    return stop
  })
}
