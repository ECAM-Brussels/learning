import { createMemo } from 'solid-js'
import { settleVerdicts } from '../grade'
import type { Compute, Merge, StepSchema, TypesOf } from '../stepProps'
import type { StepBodyProps } from './props'
import type { SavedStep } from './saved'

/**
 * What the step computes (`compute`): `asked` as soon as the question shows, `answered` once it is answered,
 * and the mark of each input of the saved answer, when `grade` gives one for each.
 */
export function useComputed<S extends StepSchema, B, A>(
  props: Pick<StepBodyProps<S, B, A>, 'grade'>,
  compute: Compute<TypesOf<S>, B, A> | undefined,
  saved: SavedStep<S>,
) {
  const asked = createMemo(
    // Without `asked`, `B` is `Nothing`, which an empty object is.
    () => compute?.asked?.({ data: saved.data() }) ?? ({} as B),
    { name: 'step-asked' },
  )
  const answered = createMemo(
    (): Merge<B, A> | Promise<Merge<B, A>> => {
      const found = asked()
      const answered = compute?.answered
      // Without `answered`, `A` is `Nothing`.
      if (!answered || !saved.stored().submitted) return found as Merge<B, A>
      return Promise.resolve(
        answered({ ...found, data: saved.data(), inputs: saved.answer() }),
      ).then((more) => ({ ...found, ...more }))
    },
    { name: 'step-answered' },
  )
  /**
   * Graded again from what is saved, so that it shows after a reload too,
   * and only when an `Attempt` asks for one.
   */
  const marks = createMemo(
    async (): Promise<Record<string, boolean> | undefined> => {
      const [data, inputs, computed] = [saved.data(), saved.answer(), answered()]
      if (!saved.stored().submitted || saved.step.correct === undefined) return undefined
      return (await settleVerdicts(props.grade({ data, inputs, computed }))).marks
    },
    { name: 'step-marks', lazy: true },
  )
  return { asked, answered, marks }
}
