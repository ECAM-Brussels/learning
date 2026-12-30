import {
  action,
  createMemo,
  createOptimistic,
  createSignal,
  snapshot,
  useContext,
  type Accessor,
} from 'solid-js'
import { hasPermissions } from '../../auth/permissions'
import { AnswerStorage, type ExerciseContext } from '../context'
import type { Options } from '../options'
import type { StepSchema } from '../stepProps'
import type { StepPlace } from './place'
import type { SavedStep } from './saved'
import type { StepSkill } from './skill'
import { revalidateAnswers } from './submission'

type ToolsContext<S extends StepSchema> = {
  place: StepPlace
  saved: SavedStep<S>
  options: Accessor<Options<'output'>>
  canSubmit: Accessor<boolean>
  exerciseContext: Accessor<ExerciseContext>
}

/**
 * Starting an exercise again, from an empty answer, with its button « Recommencer l'exercice »:
 * on its first step, once answered, when its options and the student's permissions allow it.
 */
export function useReset<S extends StepSchema>(ctx: ToolsContext<S>) {
  const { place, saved, options, canSubmit, exerciseContext } = ctx
  // Answers kept apart from the server are the reader's own to delete.
  const isolated = useContext(AnswerStorage) !== null
  /**
   * The permission, apart from what decides whether it matters, and asked only once it does (lazy):
   * an async memo reading a memo that waits on the options' makes Solid's dev build take it for
   * a read after its await, and error.
   */
  const canDeleteOwn = createMemo(async () => isolated || hasPermissions(['exercise:deleteOwn']), {
    name: 'step-can-delete-own',
    lazy: true,
  })
  const canReset = createMemo(
    () =>
      !canSubmit() &&
      !options().readOnly &&
      place.stepContext().position === 0 &&
      saved.step.submitted &&
      options().allowResets &&
      canDeleteOwn(),
    { name: 'step-can-reset' },
  )
  const [resetting, setResetting] = createOptimistic(false)
  const reset = action(async function* () {
    if (!canReset()) return
    setResetting(true)
    // Starting again starts from an empty answer, keeping the data, which a generated question was drawn from.
    saved.setStep((s) => {
      s.state = {} as typeof s.state
      s.submitted = false
      s.correct = undefined
    })
    const { position, ...sequencePlace } = place.stepContext()
    yield exerciseContext().reset(sequencePlace, options())
    revalidateAnswers(exerciseContext(), place.sequenceContext, true)
  })
  return { canReset, resetting, reset }
}

/** The answers of the class to the exercise, live, for whoever may read them: on its first step only. */
export function useStats(ctx: Pick<ToolsContext<StepSchema>, 'place' | 'exerciseContext'>) {
  const isolated = useContext(AnswerStorage) !== null
  // Lazy, as `canDeleteOwn` in `useReset`.
  const canReadStats = createMemo(async () => hasPermissions(['exercise:read']), {
    name: 'step-can-read-stats',
    lazy: true,
  })
  return createMemo(
    () => {
      const watch = ctx.exerciseContext().watchStats
      if (isolated || !watch || ctx.place.stepContext().position !== 0) return null
      return canReadStats() ? watch : null
    },
    { name: 'step-watch-stats' },
  )
}

/**
 * The help a student may ask for while the step awaits an answer, with the button « Aide ».
 * Asking for it is recorded, as a wrong attempt on an exercise's first step for mastery.
 */
export function useHelp<S extends StepSchema>(
  ctx: Pick<ToolsContext<S>, 'place' | 'saved' | 'exerciseContext'> & {
    skill: StepSkill
    /** The step's name and version, saved with the record. */
    identify: () => { stepName?: string; version: number }
  },
) {
  const [helped, setHelped] = createSignal(false, { name: 'step-helped' })
  const askHelp = async () => {
    setHelped(true)
    const before = snapshot(ctx.saved.step)
    const skill = await ctx.skill.findSkill(before.data)
    await ctx.exerciseContext().recordHelp?.(ctx.place.stepContext(), {
      data: before.data,
      skill,
      ...ctx.identify(),
    })
  }
  return { helped, askHelp }
}
