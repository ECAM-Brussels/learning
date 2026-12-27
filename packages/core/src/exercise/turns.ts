/**
 * The words of a conversation with an exercise, one per turn:
 * `testConversation` checks them in a test, and `Preview` plays the student's on a page,
 * so that a page can show what a test checks.
 */

/** An exercise made by `createStep`, which carries its schema. */
export type Exercise = { config: { schema: { inputs: object } } }

/** Whether a union of keys has a single member. */
type IsSingle<K extends PropertyKey> = [K] extends [never]
  ? false
  : { [P in K]: [Exclude<K, P>] extends [never] ? true : false }[K]

/**
 * The values of an answer to this exercise, by the names of its fields, each required:
 * the compiler refuses a name the exercise doesn't have.
 * An exercise with a single field also takes its value alone.
 */
type AnswerTo<C extends Exercise> =
  // An input left out stays empty, as a step's second field of another dimension.
  | { [K in keyof C['config']['schema']['inputs']]?: string }
  | (IsSingle<keyof C['config']['schema']['inputs']> extends true ? string : never)

/** One turn of a conversation: what the student does, or what the page must do then. */
export type Turn =
  | { word: 'answers'; exercise: Exercise; answer: string | Record<string, string> }
  | { word: 'asksHelp'; exercise: Exercise }
  | { word: 'shows'; text: string }
  | { word: 'asks'; exercise: Exercise; text?: string }
  | {
      word: 'refuses'
      exercise: Exercise
      answer: string | Record<string, string>
      because: string
    }
  | { word: 'ends' }

/**
 * The student answers this exercise, which must be the one waiting,
 * naming its fields, `answers(RemarkableIdentity, { attemptA: 'x', attemptB: '3' })`, those left out staying empty,
 * or giving the value alone when it has a single one, `answers(Root, '2')`.
 * A multiple choice takes the keys of the choices to tick, `answers(MultipleChoice, 'b')`, or `'a, c'` for several,
 * or the text of the one to tick, `answers(MultipleChoice, "J'ai oublié la racine carrée")`,
 * and a point its coordinates, `answers(RightAngleVertex, '-1 ; 6')`.
 */
export const answers = <C extends Exercise>(exercise: C, answer: AnswerTo<C>): Turn => ({
  word: 'answers',
  exercise,
  answer: typed(answer),
})

/** The fields the student types in, those left out staying empty. */
const typed = (answer: string | Partial<Record<string, string>>) =>
  typeof answer === 'string'
    ? answer
    : (Object.fromEntries(
        Object.entries(answer).filter(([, value]) => value !== undefined),
      ) as Record<string, string>)

/**
 * A vector as a student enters it in the field of a `'vector2'` or `'vector3'` input, a box for each component.
 *
 * @example
 * answers(VectorSum, { x3: typedVector('1', '-2', '0') })
 */
export const typedVector = (...components: (string | number)[]) =>
  components.map((c, i) => `\\placeholder[x${i + 1}]{${c}}`).join('\\\\')

/** The student asks for the help of this exercise, which must be the one waiting, with its button « Aide ». */
export const asksHelp = (exercise: Exercise): Turn => ({ word: 'asksHelp', exercise })

/**
 * The page shows this text since the student's last answer: text shown before doesn't count.
 * An icon reads as its label, in its place: a mark as `Correct` or `Incorrect`.
 */
export const shows = (text: string): Turn => ({ word: 'shows', text })

/**
 * The next question is this exercise, such as `Root`, and says this text if given.
 * An answer already checks which exercise it answers: this is for a question's text,
 * or a question the script leaves unanswered.
 */
export const asks = (exercise: Exercise, text?: string): Turn => ({ word: 'asks', exercise, text })

/** Typing this answer to this exercise, the student can't submit it, and the page says why. */
export const refuses = <C extends Exercise>(
  exercise: C,
  answer: AnswerTo<C>,
  { because }: { because: string },
): Turn => ({ word: 'refuses', exercise, answer: typed(answer), because })

/** No question is left to answer. */
export const ends = (): Turn => ({ word: 'ends' })

/**
 * Text compared as written, spaces and braces left out:
 * formulas show as their LaTeX, which varies in them, `x^{2} - 81` as `x^2-81`.
 */
export const squeeze = (text: string | null) => (text ?? '').replace(/[\s{}]+/g, '')
