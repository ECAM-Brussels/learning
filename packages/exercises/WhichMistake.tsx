import { Coach } from '@learning/components'
import { createDerivedStep, schemas, tex, type Expression, type Vector } from '@learning/core'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createContext, Match, Show, Switch, useContext } from 'solid-js'
import * as v from 'valibot'
import { MultipleChoice } from './MultipleChoice'

/** A frequent mistake of an exercise, as `WhichMistake` offers it. */
export type Mistake = {
  /**
   * What the student did, in the first person, as they saw it, even in a formula:
   * « J'ai oublié la racine carrée », « J'ai calculé (−3)² = −9 ».
   */
  said: string
  /** The same, as the correction names it: « en oubliant la racine carrée ». */
  doing: string
  /**
   * The answers it gives: numbers, or vectors, such as the components of `AB`.
   * Several when it names a cause rather than a calculation,
   * such as a side of the right angle wrong, by any of the ways to get it wrong.
   */
  gives: (Expression<'output'> | Vector)[]
  /**
   * A short piece of advice, shown once the student has said where their answer came from,
   * to see the exercise rather than its formula: « Conseil : dessine le triangle… ».
   */
  tip?: string
}

type Value = Expression<'output'> | Vector
const isVector = (value: Value): value is Vector => 'components' in value
// A rounded value stays as it is: simplified, 0.9 would become a fraction.
const shown = (value: Expression<'output'>) => (value.isExact() ? value.simplify() : value)
const equal = async (a: Value, b: Value, error: number) =>
  isVector(a) ? isVector(b) && a.isEqual(b) : !isVector(b) && a.isEqual(b, error)

/**
 * The mistakes the student's answer comes from, `found`, by their keys:
 * several when they give the same value, none when it comes from none of them.
 * Then those to offer, `count` in all: those found, then the others in their order,
 * leaving out any that gives the right answer, which its correction would tell.
 * List an exercise's mistakes from the most frequent, so that the likeliest are offered.
 * A rounded answer is compared within `error`, such as `0.1` for an angle rounded to the tenth.
 *
 * @example
 * const mistakes = createMemo(() => findMistakes(ctx.inputs.length, ctx.data.AB, mistakesOf(ctx.data)))
 * <WhichMistake name="AB" mistakes={mistakes().offered} found={mistakes().found} />
 */
export async function findMistakes(
  answer: Value,
  right: Value,
  mistakes: Record<string, Mistake>,
  { count = 4, error = 0 }: { count?: number; error?: number } = {},
) {
  // Each mistake without the values that are the right answer: a mistake left with none is no mistake here.
  const wrong = Object.fromEntries(
    await Promise.all(
      Object.entries(mistakes).map(async ([key, mistake]) => {
        const isRight = await Promise.all(mistake.gives.map((value) => equal(right, value, error)))
        return [key, { ...mistake, gives: mistake.gives.filter((_, i) => !isRight[i]) }] as const
      }),
    ),
  )
  const keys = Object.keys(wrong).filter((key) => wrong[key]!.gives.length > 0)
  const gives = await Promise.all(
    keys.map(async (key) =>
      (await Promise.all(wrong[key]!.gives.map((value) => equal(answer, value, error)))).some(
        Boolean,
      ),
    ),
  )
  const found = keys.filter((_, i) => gives[i])
  const others = keys.filter((_, i) => !gives[i])
  const offered = [...found, ...others].slice(0, count)
  return { found, offered: Object.fromEntries(offered.map((key) => [key, wrong[key]!])) }
}

/** A value as the student wrote it, named: `AB = 7`, or `\overrightarrow{AB}(1 ; 2)` for a vector. */
function Named(props: { name: string; value: Value }) {
  return (
    <Show
      when={isVector(props.value) && props.value}
      fallback={tex`${props.name} = ${shown(props.value as Expression<'output'>)}`}
    >
      {(vector) => tex`${props.name}${vector().coordinates()}`}
    </Show>
  )
}

/**
 * Asks the student which frequent mistake their first answer, `answer`, came from,
 * once they have found the right one through the remediation:
 * « Tu avais d'abord trouvé AB = 7. D'où venait cette réponse ? »,
 * the choices being what they would say they did, shuffled:
 * knowing how to solve it, they compare rather than guess.
 * Every mistake of `found` is right, as several can give the same answer.
 * After a wrong pick, it says what that mistake would have given, `name = …`, or `name(x ; y)` for a vector,
 * or only that it gives another answer when it gives several, then what gives the student's answer,
 * and goes on with its children, as after a right one.
 * After either, the coach gives the tip of the mistake the answer came from.
 * `Reflect` asks it only when a mistake was found.
 *
 * @example
 * <WhichMistake name="AB" answer={ctx.inputs.length} mistakes={mistakes().offered} found={mistakes().found} />
 */
export const WhichMistake = createDerivedStep(
  MultipleChoice,
  {
    /** What the answer is, in LaTeX, such as `AB`. */
    name: v.string(),
    /** The student's first answer. */
    answer: v.union([schemas.vector, schemas.expr]),
    mistakes: v.record(
      v.string(),
      v.object({
        said: v.string(),
        doing: v.string(),
        gives: v.array(v.union([schemas.vector, schemas.expr])),
        tip: v.optional(v.string()),
      }),
    ),
    /** The keys of the mistakes that give the student's answer. */
    found: v.pipe(v.array(v.string()), v.minLength(1, 'WhichMistake needs a mistake found')),
  },
  (data) => ({
    prompt: (
      <p>
        Tu avais d'abord trouvé <Named name={data.name} value={data.answer} />. D'où venait cette
        réponse{'\u202f'}?
      </p>
    ),
    choices: new Map(Object.entries(data.mistakes).map(([key, mistake]) => [key, mistake.said])),
    grade: (selection) => [...selection].length === 1 && data.found.includes([...selection][0]!),
    single: true,
    shuffle: true,
  }),
  {
    feedback: (ctx) => {
      const picked = () => ctx.data.mistakes[ctx.inputs.selection[0] ?? '']
      const source = () => ctx.data.mistakes[ctx.data.found[0]!]
      return (
        <>
          <Show when={!ctx.correct && picked()}>
            {(mistake) => (
              <Coach>
                Non{'\u00a0'}: {mistake().doing}, tu aurais trouvé{' '}
                <Switch fallback="une autre réponse">
                  <Match when={mistake().gives.length === 1 && mistake().gives[0]}>
                    {(value) => <Named name={ctx.data.name} value={value()} />}
                  </Match>
                </Switch>
                . Ta réponse s'obtient {source()?.doing}.
              </Coach>
            )}
          </Show>
          <Show when={source()?.tip}>{(tip) => <Coach>{tip()}</Coach>}</Show>
          <Show when={!ctx.correct}>{ctx.next}</Show>
        </>
      )
    },
  },
)

/**
 * What follows the right answer of a remediation, `children`,
 * after the student says which mistake their first answer came from (`WhichMistake`) when one was found:
 * put it in the children of the question asked again, `<ctx.Self><Reflect …>{ctx.next}</Reflect></ctx.Self>`.
 */
export function Reflect(props: {
  name: string
  answer: Value
  mistakes: { found: string[]; offered: Record<string, Mistake> }
  children?: JSX.Element
}) {
  return (
    <Show when={props.mistakes.found.length > 0} fallback={props.children}>
      <WhichMistake
        name={props.name}
        answer={props.answer}
        mistakes={props.mistakes.offered}
        found={props.mistakes.found}
      >
        {props.children}
      </WhichMistake>
    </Show>
  )
}

const Hinted = createContext<string | null>(null)

/**
 * Whether the step named `step` is asked again after a hint (`AfterHint`):
 * another near miss then goes to the scaffold rather than to a second hint.
 */
export const useHinted = (step: string) => useContext(Hinted) === step

/** The question asked again after a hint about a near miss, `children`, in the remediation of `step`. */
export function AfterHint(props: { step: string; children: JSX.Element }) {
  return <Hinted value={props.step}>{props.children}</Hinted>
}

/** A scaffold, `children`: the question asked again at its end may have a hint again. */
export function Scaffold(props: { children: JSX.Element }) {
  return <Hinted value={null}>{props.children}</Hinted>
}
