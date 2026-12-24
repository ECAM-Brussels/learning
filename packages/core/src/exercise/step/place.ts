import { useLocation } from '@solidjs/router'
import { createMemo, untrack, useContext } from 'solid-js'
import { AnswerStorage, exerciseAnchor, StepContext } from '../context'

/**
 * Where a step's answers are saved: under the page and its sequence's id, at its position.
 * An exercise of its own names the sequence with its `id`;
 * a step inside a sequence, or in another step's feedback, takes the place they give it.
 */
export function useStepPlace(props: { id?: string }) {
  const inherited = useContext(StepContext)
  /** The position a generated sequence gives this question, which it claims once. */
  const slot = untrack(() => inherited?.().claim?.())
  const location = useLocation()
  const storage = useContext(AnswerStorage)
  const sequenceContext = createMemo(() => {
    const sequenceId = props.id ?? inherited?.().sequenceId
    // Answers are saved under the page and this id: steps without one would share, and overwrite, each other's.
    if (!sequenceId) {
      throw new Error(
        'An exercise needs an id, given to it or to the Sequence around it, to save its answers',
      )
    }
    return { url: storage?.url ?? location.pathname, sequenceId }
  })
  const stepContext = createMemo(() => ({
    ...sequenceContext(),
    sequencePosition: slot ?? inherited?.().sequencePosition ?? 0,
    position: inherited?.().position ?? 0,
    generated: props.id === undefined && (inherited?.().generated ?? false),
  }))
  return {
    /** The step or sequence around it, if any. */
    parent: inherited,
    /** Whether the step is inside another step or a sequence, rather than an exercise of its own. */
    inherited: inherited !== null,
    /** The id of an exercise of its own, which names it on the page: none for a step inside another or a sequence. */
    ownId: () => (inherited ? undefined : props.id),
    /** Its anchor on the page, to link to an exercise of its own. */
    anchor: () => (!inherited && props.id ? exerciseAnchor(props.id) : undefined),
    slot,
    sequenceContext,
    stepContext,
  }
}

export type StepPlace = ReturnType<typeof useStepPlace>
