import { createMemo, isPending, Loading, useContext, type ParentComponent } from 'solid-js'
import { CheckMark } from './CheckMark'
import { FeedbackContext } from './FeedbackContext'
import { cn } from './classes'

/**
 * The line where a student answers in a step's prompt: its fields, then a check mark once graded.
 * `correct` sets the mark yourself, for a custom field.
 *
 * @example
 * prompt: (ctx) => (
 *   <>
 *     <p>Calculez la dérivée de {tex`${ctx.data.f}`}.</p>
 *     <Attempt>{tex`f'(x) =`} <ctx.fields.attempt /></Attempt>
 *   </>
 * )
 */
export const Attempt: ParentComponent<{
  class?: string
  /** Whether the answer is right, shown as a check mark: the step's grade by default. */
  correct?: boolean
  /**
   * The input on this line, whose own mark it shows, when the step's `grade` gives one for each input.
   * Use the prompt's `ctx.Attempt`, whose `field` can only name one of the step's inputs.
   *
   * @example
   * <ctx.Attempt field="alpha">{tex`\alpha=`}<ctx.fields.alpha /></ctx.Attempt>
   */
  field?: string
}> = (props) => {
  const context = useContext(FeedbackContext)
  const value = createMemo(
    () =>
      props.correct ??
      (props.field !== undefined && context.mark ? context.mark(props.field) : context.correct),
  )
  const grading = createMemo(() => value() === undefined && isPending(value))
  return (
    <div
      class={cn('flex items-center justify-center gap-2 *:min-w-0 max-sm:flex-wrap', props.class)}
    >
      {props.children}{' '}
      <Loading>
        <CheckMark value={value()} />
        {grading() && '...'}
      </Loading>
    </div>
  )
}
