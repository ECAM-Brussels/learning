import { Attempt } from '@learning/components'
import { Content, createStep } from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'

/** The items of an answer such as "A, C, B", "A C B", "1/4, 1/2" or "[1, 3] [2]". */
export const tokens = (text: string | undefined) =>
  (text ?? '')
    .split(/[\s,;>→|()[\]]+|(?<!\d)-(?!\d)/)
    .filter(Boolean)
    .map((token) => token.toUpperCase())

function toNumber(token: string) {
  const [numerator, denominator] = token.split('/')
  const value =
    denominator === undefined ? Number(numerator) : Number(numerator) / Number(denominator)
  return Number.isFinite(value) ? value : Number.NaN
}

/**
 * Whether an answer matches the expected one:
 * the same items in the same order, the same items in any order, or the same numbers,
 * a fraction or a decimal close to it, as 0.333 for 1/3.
 */
export function matches(attempt: string | undefined, answer: string, mode: Mode) {
  const given = tokens(attempt)
  const expected = tokens(answer)
  if (given.length !== expected.length) return false
  if (mode === 'set')
    return (
      [...given].sort((a, b) => a.localeCompare(b)).join() ===
      [...expected].sort((a, b) => a.localeCompare(b)).join()
    )
  if (mode === 'numbers')
    return given.every((token, i) => Math.abs(toNumber(token) - toNumber(expected[i]!)) < 2e-3)
  return given.join() === expected.join()
}

type Mode = 'order' | 'set' | 'numbers'

/**
 * An algorithm applied by hand, answered with a list of vertices, letters or numbers;
 * when the answer is wrong, the right one is shown, as practice questions follow one another.
 */
export const ByHand = createStep({
  schema: {
    data: {
      prompt: 'jsx',
      /** The right answer, as shown to students, such as "A, C, B" or "1/4, 1/2, 1/4". */
      answer: v.string(),
      /** How answers are compared: in order (by default), as a set, or as numbers. */
      mode: v.optional(v.picklist(['order', 'set', 'numbers'])),
      /** An example of the format, such as "A, B, C". */
      example: v.string(),
    },
    inputs: { attempt: 'string' },
  },
  prompt: (ctx) => (
    <>
      <Content of={ctx.data.prompt} />
      <Attempt>
        <label class="my-4 block">
          Answer (e.g. <code>{ctx.data.example}</code>): <ctx.fields.attempt />
        </label>
      </Attempt>
    </>
  ),
  grade: (ctx) => matches(ctx.inputs.attempt, ctx.data.answer, ctx.data.mode ?? 'order'),
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <p>
        The answer: <strong>{ctx.data.answer}</strong>.
      </p>
    </Show>
  ),
})
