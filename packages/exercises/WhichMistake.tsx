import { Coach } from '@learning/components'
import { createDerivedStep, schemas, tex, type Expression, type Vector } from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { MultipleChoice } from './MultipleChoice'

/** A frequent mistake of an exercise, as `WhichMistake` offers it. */
export type Mistake = {
  /** What the student did, in the first person: « J'ai oublié la racine carrée ». */
  said: string
  /** The same, as the correction names it: « en oubliant la racine carrée ». */
  doing: string
  /** The answer it gives: a number, or a vector, such as the components of `AB`. */
  gives: Expression<'output'> | Vector
}

const isVector = (value: Expression<'output'> | Vector): value is Vector => 'components' in value
const equal = async (a: Expression<'output'> | Vector, b: Expression<'output'> | Vector) =>
  isVector(a) ? isVector(b) && a.isEqual(b) : !isVector(b) && a.isEqual(b)

/**
 * The mistakes the student's answer comes from, `found`, by their keys:
 * several when they give the same value, none when it comes from none of them.
 * Then those to offer, `count` in all: those found, then the others in their order,
 * leaving out any that gives the right answer, which its correction would tell.
 * List an exercise's mistakes from the most frequent, so that the likeliest are offered.
 *
 * @example
 * const mistakes = createMemo(() => findMistakes(ctx.inputs.length, ctx.data.AB, mistakesOf(ctx.data)))
 * <WhichMistake name="AB" mistakes={mistakes().offered} found={mistakes().found} />
 */
export async function findMistakes(
  answer: Expression<'output'> | Vector,
  right: Expression<'output'> | Vector,
  mistakes: Record<string, Mistake>,
  count = 4,
) {
  const keys = Object.keys(mistakes)
  const [gives, givesRight] = await Promise.all([
    Promise.all(keys.map((key) => equal(answer, mistakes[key]!.gives))),
    Promise.all(keys.map((key) => equal(right, mistakes[key]!.gives))),
  ])
  const found = keys.filter((_, i) => gives[i])
  const others = keys.filter((key, i) => !gives[i] && !givesRight[i])
  const offered = [...found, ...others].slice(0, count)
  return { found, offered: Object.fromEntries(offered.map((key) => [key, mistakes[key]!])) }
}

/**
 * Asks the student which frequent mistake their answer comes from, « D'où vient ta réponse ? »,
 * the choices being what they would say they did, shuffled:
 * they think about what they did rather than being told.
 * Every mistake of `found` is right, as several can give the same answer.
 * After a wrong pick, it says what that mistake would have given, `name = …`, or `name(x ; y)` for a vector,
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
        gives: v.union([schemas.vector, schemas.expr]),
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
                Non{' '}: {mistake().doing}, tu aurais trouvé{' '}
                <Show
                  when={isVector(mistake().gives) && (mistake().gives as Vector)}
                  fallback={tex`${ctx.data.name} = ${(mistake().gives as Expression<'output'>).simplify()}`}
                >
                  {(vector) => tex`${ctx.data.name}${vector().coordinates()}`}
                </Show>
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
