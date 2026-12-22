import { createEffect, snapshot, until, untrack, useContext, type Accessor } from 'solid-js'
import { PreviewContext, waitForTurnAnswer, type PreviewAction } from '../preview'
import { kinds } from '../registry'
import type { RawShape } from '../shape'

/**
 * Which of a preview's turns are this step's, and whether it is answering one:
 * a step that waits for a turn's answer doesn't save an empty one meanwhile.
 */
export function usePreviewTurns(kind: Accessor<string | undefined>) {
  const preview = useContext(PreviewContext)
  let answering = false
  return {
    preview,
    /** Whether a turn names this step. By its config: in development, hot reloading wraps the step a page imports in a proxy of its own. */
    isMine: (turn: PreviewAction | undefined) =>
      turn !== undefined && turn.exercise.config === kinds.get(kind() ?? '')?.config,
    isAnswering: () => answering,
    setAnswering: (value: boolean) => {
      answering = value
    },
  }
}

export type PreviewTurns = ReturnType<typeof usePreviewTurns>

/**
 * Plays a preview's turn that names this step: it takes it once it can take an answer, saved or not,
 * and one answer at a time, which it submits once the page shows what the answer names.
 */
export function usePlayTurns(options: {
  turns: PreviewTurns
  /** Whether the step can take the turn: seen, its question computed, and waiting for an answer. */
  ready: Accessor<boolean>
  inputs: Accessor<RawShape>
  form: Accessor<HTMLFormElement | null>
  draft: Record<string, unknown>
  hasHelp: Accessor<boolean>
  askHelp: () => Promise<void>
  submit: (answer: Record<string, unknown>) => void
  kind: Accessor<string | undefined>
}) {
  const { turns, form, draft } = options
  const preview = turns.preview
  if (!preview) return
  createEffect(
    () => {
      const next = preview.next()
      return options.ready() && turns.isMine(next) ? next : undefined
    },
    (turn) => {
      if (!turn || (turn.word === 'answers' && turns.isAnswering()) || !preview.take(turn)) return
      untrack(() => {
        if (turn.word === 'asksHelp') {
          if (options.hasHelp()) void options.askHelp()
          else console.error('A preview asks for help a step without any', options.kind())
          return
        }
        turns.setAnswering(true)
        // Once the page shows the choices it names, which may come after the step settles.
        void waitForTurnAnswer(turn.answer, options.inputs(), form()).then(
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
            void until(() => ticked.every((field) => draft[field] !== undefined), {
              timeout: 10_000,
            }).then(
              () => options.submit({ ...snapshot(draft), ...values }),
              () => console.error('A preview tick was never stored', ticked),
            )
          },
        )
      })
    },
  )
}
