import { Coach } from '@learning/components'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createContext, Show } from 'solid-js'
import type { Expression, Vector } from '../expr'
import { MultipleChoice } from './MultipleChoice'

/**
 * What the coach says: a string, shown as it is written,
 * or a function that returns JSX, for math or components, created only where it is shown.
 */
export type Text = string | (() => JSX.Element)

const show = (text: Text) => (typeof text === 'string' ? text : text())

/** What a mistake that the final question offers says of itself. */
export type Offered = {
  /** The choice of the final question, as the student would say what they did: « J'ai oublié la racine carrée ». */
  label: Text
  /** What the coach says once the student has picked a choice, when the answer came from this mistake. */
  tip?: Text
}

/** How deep a step is in other steps' scaffolds: 0 for the exercise itself. */
export const ScaffoldDepth = createContext(0)

/**
 * Asks the student which frequent mistake their first answer came from,
 * once they have found the right one through the scaffold: the choices are what they would say they did, shuffled,
 * the mistakes it comes from first, then others, four in all;
 * knowing how to solve it, they compare rather than guess.
 * Every mistake the answer comes from is right, as several can give the same answer.
 * After a wrong pick, the coach says which it was and gives its tip; after a right one, the tip of the mistake picked;
 * then what follows, its children.
 */
export function FinalQuestion(props: {
  ask: JSX.Element
  found: Offered[]
  others: Offered[]
  children?: JSX.Element
}) {
  const offered = () => [...props.found, ...props.others].slice(0, 4)
  const source = () => props.found[0]!
  return (
    <MultipleChoice
      prompt={props.ask}
      choices={new Map(offered().map((mistake, i) => [String(i), show(mistake.label)]))}
      grade={(selection) => [...selection].every((key) => Number(key) < props.found.length)}
      single
      shuffle
      feedback={(ctx) => (
        <>
          <Show when={!ctx.correct}>
            <Coach>
              Non, c'était plutôt{' '}: «{' '}
              {show(source().label)}
              {' '}».
            </Coach>
          </Show>
          <Show when={(ctx.correct ? offered()[Number(ctx.inputs.selection[0])] : source())?.tip}>
            {(tip) => <Coach>{show(tip())}</Coach>}
          </Show>
          <Show when={!ctx.correct}>{ctx.next}</Show>
        </>
      )}
    >
      {props.children}
    </MultipleChoice>
  )
}

/** What an answer is: a number or an expression, or a vector. */
export type Value = Expression<'output'> | Vector
const isVector = (value: Value): value is Vector => 'components' in value

/** Whether two answers are the same, numbers within `error`. */
export const equal = async (a: Value, b: Value, error = 0) =>
  isVector(a) ? isVector(b) && a.isEqual(b) : !isVector(b) && a.isEqual(b, { tolerance: error })

/**
 * Whether `answer` is one of `values`, numbers within `error`, leaving out those equal to `except`,
 * the right answer, for a mistake that gives several answers, some of which may be right for these data.
 *
 * @example
 * when: ({ length }) => gives(length, [A.add(B).norm(), B.norm()], { except: data.AB })
 */
export async function gives(
  answer: Value,
  values: Value[],
  { error = 0, except }: { error?: number; except?: Value } = {},
) {
  const results = await Promise.all(
    values.map(
      async (value) =>
        (except === undefined || !(await equal(value, except, error))) &&
        (await equal(answer, value, error)),
    ),
  )
  return results.some(Boolean)
}
