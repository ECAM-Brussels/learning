import type { SkillId } from '@learning/skills'
import { useLocation, type CachedFunction } from '@solidjs/router'
import { createContext, onSettled, type Accessor } from 'solid-js'
import type { Options } from './options'
import type { StoredStep } from './shape'

export type StepContext = {
  url: string
  sequenceId: string
  sequencePosition: number
  position: number
  generated?: boolean
}

export const StepContext = createContext<Accessor<StepContext & { claim?: () => number }> | null>(
  null,
)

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
  fetchSequence: CachedFunction<
    (
      ctx: Omit<StepContext, 'position' | 'sequencePosition'>,
    ) => Promise<Record<number, Record<number, StoredStep | undefined | null>>>
  >
  getProgress: CachedFunction<
    (
      ctx: Omit<StepContext, 'position' | 'sequencePosition'>,
    ) => Promise<Record<number, boolean | null | undefined>>
  >
  saveStep: (ctx: StepContext, step: StoredStep, options: Options) => Promise<void>
  reset: (ctx: Omit<StepContext, 'position'>, options: Options) => Promise<void>
  /** Records that the student asked for a step's help; only for a signed-in student, whose mastery it counts against. */
  recordHelp?: (
    ctx: StepContext,
    step: { data: unknown; skill?: string; stepName?: string; version?: number },
  ) => Promise<void>
  getStats?: (ctx: Omit<StepContext, 'position' | 'sequencePosition'>) => Promise<
    {
      id: string
      email: string
      name: string
      progress: { i: number; correct: boolean | null }[]
    }[]
  >
  watchStats?: (ctx: Omit<StepContext, 'position'>) => AsyncIterable<ExerciseStats>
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
