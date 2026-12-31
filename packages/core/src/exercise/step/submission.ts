import { revalidate } from '@solidjs/router'
import { throttle } from 'es-toolkit'
import {
  action,
  affects,
  createEffect,
  createOptimistic,
  createSignal,
  snapshot,
  untrack,
  type Accessor,
} from 'solid-js'
import { isUnchecked, safeParseAnswer, withoutBlanks } from '../answer'
import type { ExerciseContext } from '../context'
import { gradeAnswer, gradeParsed } from '../grade'
import type { GradeSaved } from '../grading/shared'
import { currentVersion, isAnotherStep, migrateSaved } from '../migrate'
import type { Options } from '../options'
import { getMyMastery, getMyProgress } from '../progress.remote'
import { answerRecorder, kinds } from '../registry'
import { isDrawn, type StepSchema, type TypesOf } from '../stepProps'
import type { StoredStep } from '../storedStep'
import type { StepDraft } from './draft'
import type { StepPlace } from './place'
import type { Draft, StepBodyProps } from './props'
import type { SavedStep } from './saved'
import type { StepSkill } from './skill'
import type { PreviewTurns } from './turns'

/** Refetches what an answer changes: the sequence's answers and progress, and the student's when it is graded. */
export function revalidateAnswers(
  context: ExerciseContext,
  sequence: StepPlace['sequenceContext'],
  graded: boolean,
) {
  revalidate([
    context.fetchSequence.keyFor(sequence()),
    context.getProgress.keyFor(sequence()),
    ...(graded ? [getMyProgress.key, getMyMastery.key] : []),
  ])
}

/**
 * Submits an answer: grades it, saves it with the step's data and skill, and refetches the page's answers.
 * An empty answer saves the question without grading it, as when the step is first seen.
 */
export function useSubmission<S extends StepSchema, B, A>(
  props: Pick<
    StepBodyProps<S, B, A>,
    'grade' | 'compute' | 'compiled' | 'kind' | 'name' | 'migrations'
  >,
  ctx: {
    place: StepPlace
    saved: SavedStep<S>
    draft: StepDraft<S>
    options: Accessor<Options<'output'>>
    canSubmit: Accessor<boolean>
    skill: StepSkill
    exerciseContext: Accessor<ExerciseContext>
    /** Whether the step is in a preview, whose refused answers are its author's mistake. */
    inPreview: boolean
  },
) {
  const { place, saved, draft, options, canSubmit, skill, exerciseContext } = ctx
  const [status, setStatus] = createOptimistic<'ready' | 'grading' | 'submitting'>('ready')
  /** How many answers were graded and saved here, marked on the form for tests (`converse`). */
  const [graded, setGraded] = createSignal(0, { name: 'step-graded' })
  /** Whether the last answer couldn't be graded or saved, as when the connection drops: the student submits it again. */
  const [failed, setFailed] = createSignal(false, { name: 'step-failed' })
  const submit = throttle(
    action(async function* (newState: Draft<S>) {
      if (!canSubmit()) return
      // Read before the first await, where the store can't be read, and from the store rather than `data()`:
      // a step saved as soon as it is seen may still be loading, which `data()` would wait for.
      const before = snapshot(saved.step)
      const grading = { grade: props.grade, compute: props.compute, compiled: props.compiled }
      // An empty answer saves the question as seen, ungraded: the answer's schema would refuse it.
      const answer = withoutBlanks(newState)
      const submitted = Object.keys(answer).length > 0
      let state: Partial<TypesOf<S>['inputs']> = {}
      let correct: boolean | undefined = undefined
      if (submitted) {
        const parsed = await safeParseAnswer(draft.answerSchema(), answer)
        if (!parsed.success) {
          // The checks' messages already tell the student why, but not the author of a preview,
          // unless a check couldn't run, whose error is logged already.
          if (ctx.inPreview && !parsed.issues.every(isUnchecked)) {
            console.error(
              'A preview answer is refused',
              newState,
              parsed.issues.map((issue) => issue.message),
            )
          }
          return
        }
        state = parsed.output
        setStatus('grading')
        affects(saved.step, 'submitted')
      }
      let toSave: StoredStep
      try {
        if (submitted) {
          correct = (await gradeParsed(grading, before.data, state as TypesOf<S>['inputs'])).correct
          setStatus('submitting')
        }
        const payload = {
          ...before,
          state,
          submitted,
          correct,
          skill: await skill.findSkill(before.data),
          stepName: props.name,
          version: currentVersion(props.migrations),
        }
        toSave = JSON.parse(JSON.stringify(payload)) as typeof payload
        yield exerciseContext().saveStep(place.stepContext(), toSave, options())
      } catch (error) {
        // An empty answer only says that the question was seen: the student has nothing to submit again.
        if (!submitted) throw error
        console.error('Could not save an answer', error)
        setFailed(true)
        return
      }
      setFailed(false)
      const self = props.kind ? kinds.get(props.kind) : undefined
      if (submitted && self) answerRecorder.current?.(self, toSave)
      // An empty save, as on opening the step, changes no one's progress.
      revalidateAnswers(exerciseContext(), place.sequenceContext, submitted)
      setGraded((n) => n + 1)
    }),
    1000,
  )
  return { status, graded, failed, submit }
}

/**
 * Saves the question as soon as the step is seen, unanswered, so that opening a page doesn't save all its questions at once.
 * A preview's turn that is this step's is submitted instead, rather than an empty answer before it.
 */
export function useSaveWhenSeen<S extends StepSchema>(ctx: {
  visible: Accessor<boolean>
  saved: SavedStep<S>
  turns: PreviewTurns
  submit: (answer: Draft<S>) => void
}) {
  const { saved, turns } = ctx
  createEffect(
    () =>
      [
        ctx.visible(),
        saved.step.submitted,
        saved.fetched(),
        turns.isMine(turns.preview?.next()),
      ] as const,
    ([isVisible, submitted, fetched, turnIsMine]) => {
      if (submitted) turns.setAnswering(false)
      if (isVisible && fetched === null && !submitted && !turnIsMine && !turns.isAnswering()) {
        // The submission reads the step and its options as they are now, once.
        untrack(() => ctx.submit({}))
      }
    },
  )
}

/**
 * Grades a saved answer, of any student, as this step now would, for a regrade.
 * The question is the saved one, except for an exercise written in the page,
 * whose data comes from the source, as when the student sees it, so that a fix to it applies.
 * Unlike the question shown (`isGenerated` in `useSavedStep`), a step in another's feedback is graded on its saved data:
 * its data comes from the answer before it, which the source doesn't hold.
 */
export function createGradeSaved<S extends StepSchema, B, A>(
  props: Pick<
    StepBodyProps<S, B, A>,
    'schema' | 'grade' | 'compute' | 'compiled' | 'data' | 'generate' | 'name' | 'migrations'
  >,
  place: StepPlace,
  exerciseData: Accessor<TypesOf<S>['dataInput']>,
): GradeSaved {
  return async (row) => {
    if (isAnotherStep(row, props.name)) return null
    const saved = migrateSaved(props.migrations, row)
    const { generated, position } = place.stepContext()
    const savedQuestion = isDrawn(props) || generated || position > 0
    return gradeAnswer(props, {
      data: { ...exerciseData(), ...(savedQuestion ? (saved.data as object) : {}) },
      state: saved.state,
    })
  }
}
