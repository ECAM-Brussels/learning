import { Coach } from '@learning/components'
import { createDerivedStep, schemas, tex, type Expression, type Vector } from '@learning/core'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { MultipleChoice } from './MultipleChoice'

/** A frequent mistake of an exercise, as `WhichMistake` offers it. */
export type Mistake = {
  /** What the student did, in the first person: « J'ai oublié la racine carrée ». */
  said: string
  /** The same, as the correction names it: « en oubliant la racine carrée ». */
  doing: string
  /**
   * The answers it gives: numbers, or vectors, such as the components of `AB`.
   * Several when it names a cause rather than a calculation,
   * such as a side of the right angle wrong, by any of the ways to get it wrong.
   */
  gives: (Expression<'output'> | Vector)[]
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

/**
 * Asks the student which frequent mistake their answer comes from, « D'où vient ta réponse ? »,
 * the choices being what they would say they did, shuffled:
 * they think about what they did rather than being told.
 * Every mistake of `found` is right, as several can give the same answer.
 * After a wrong pick, it says what that mistake would have given, `name = …`, or `name(x ; y)` for a vector,
 * or only that it gives another answer when it gives several,
 * then goes on with its children, as after a right one: their coach must read right after both.
 *
 * @example
 * <WhichMistake name="AB" mistakes={mistakes().offered} found={mistakes().found}>
 *   <Coach>Corrige alors ta réponse.</Coach>
 *   <ctx.Self />
 * </WhichMistake>
 */
export const WhichMistake = createDerivedStep(
  MultipleChoice,
  {
    /** What the answer is, in LaTeX, such as `AB`. */
    name: v.string(),
    mistakes: v.record(
      v.string(),
      v.object({
        said: v.string(),
        doing: v.string(),
        gives: v.array(v.union([schemas.vector, schemas.expr])),
      }),
    ),
    /** The keys of the mistakes that give the student's answer. */
    found: v.pipe(v.array(v.string()), v.minLength(1, 'WhichMistake needs a mistake found')),
  },
  (data) => ({
    prompt: <p>D'où vient ta réponse{' '}?</p>,
    choices: new Map(Object.entries(data.mistakes).map(([key, mistake]) => [key, mistake.said])),
    grade: (selection) => [...selection].length === 1 && data.found.includes([...selection][0]!),
    single: true,
    shuffle: true,
  }),
  {
    feedback: (ctx) => {
      const picked = () => ctx.data.mistakes[ctx.inputs.selection[0] ?? '']
      return (
        <Show when={!ctx.correct}>
          <Show when={picked()}>
            {(mistake) => (
              <Coach>
                Non{'\u00a0'}: {mistake().doing}, tu aurais trouvé{' '}
                <Switch fallback="une autre réponse">
                  <Match when={mistake().gives.length === 1 && mistake().gives[0]}>
                    {(value) => (
                      <Show
                        when={isVector(value()) && (value() as Vector)}
                        fallback={tex`${ctx.data.name} = ${shown(value() as Expression<'output'>)}`}
                      >
                        {(vector) => tex`${ctx.data.name}${vector().coordinates()}`}
                      </Show>
                    )}
                  </Match>
                </Switch>
                .
              </Coach>
            )}
          </Show>
          {ctx.next}
        </Show>
      )
    },
  },
)
