import { Coach, Markdown } from '@learning/components'
import type { Expression, FeedbackProps, Nothing, Vector } from '@learning/core'
import { dynamic } from '@solidjs/web'
import type { JSX } from '@solidjs/web/jsx-runtime'
import {
  createContext,
  createMemo,
  Match,
  Show,
  Switch,
  useContext,
  type Component,
} from 'solid-js'
import { MultipleChoice } from './MultipleChoice'

/**
 * What the coach says: a string, shown as it is written,
 * or a function that returns JSX, for math or components, created only where it is shown.
 */
export type Text = string | (() => JSX.Element)

const show = (text: Text) => (typeof text === 'string' ? text : text())

/** What a scaffold receives: the step's feedback, and `Again`, the question asked again at its end. */
export type ScaffoldProps<Data, Inputs, Computed = Nothing> = FeedbackProps<
  Data,
  Inputs,
  Computed
> & {
  /**
   * The question again, which once right asks which mistake the first answer came from, then goes on:
   * `<props.Again />`, or with other data, `<props.Again data={{ ...props.data, figure: true }} />`.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The step's own data, as FeedbackProps' Self takes it.
  Again: Component<{ data?: any }>
}

/** What a mistake that the final question may offer says of itself. */
type Offered<Data, Inputs, Computed = Nothing> = {
  /**
   * The choice of the final question, as the student would say what they did: « J'ai oublié la racine carrée »,
   * in Markdown, with maths between `$`, as every choice.
   */
  label: string
  /** What the coach says once the student has picked a choice, when the answer came from this mistake. */
  tip?: Text
  /** The scaffold when the answer comes from this mistake, instead of the exercise's. */
  scaffold?: (props: ScaffoldProps<Data, Inputs, Computed>) => JSX.Element
  tell?: never
  again?: never
}

/**
 * A frequent mistake: `when` tells whether an answer comes from it,
 * and what the coach does then depends on what else it gives.
 * - `tell`: the coach says what is wrong at once, `again` when it comes back right after,
 *   and the question is asked again; for what students wouldn't see themselves, such as a rounding.
 * - `hint`: the coach points at it without naming it, and the student tries again;
 *   if it comes back right after, it is remediated as the others.
 * - Neither: the scaffold, then the question again, and once right, the final question, which offers its `label`.
 */
export type Mistake<Data, Inputs, Computed = Nothing> = {
  /** Whether these inputs come from this mistake: the student's answer, or the right one, which a mistake offered must not give. */
  when: (inputs: Inputs) => boolean | Promise<boolean>
} & (
  | {
      tell: Text
      /** What the coach says instead when the same mistake comes back at once: more concrete, as `tell` didn't help. */
      again?: Text
      hint?: never
      label?: never
      tip?: never
      scaffold?: never
    }
  | ({ hint: Text } & Offered<Data, Inputs, Computed>)
  | ({ hint?: never } & Offered<Data, Inputs, Computed>)
)

export type RemediationSpec<Data, Inputs, Computed = Nothing> = {
  /** The right answer, as the inputs: a mistake that gives it for these data is not one here. */
  answer: (data: Data) => Inputs
  /**
   * The frequent mistakes, from the most frequent: the first that the answer comes from decides what follows.
   * Read what they need from the feedback before returning them, `({ data }) => [...]`:
   * `when` runs later, where the step's props are no longer read.
   */
  mistakes: (ctx: FeedbackProps<Data, Inputs, Computed>) => Mistake<Data, Inputs, Computed>[]
  /** The right solution built step by step, ending with `props.Again`. */
  scaffold: (props: ScaffoldProps<Data, Inputs, Computed>) => JSX.Element
  /** The final question, about `first`, the student's first answer: « D'où venait ta première réponse ? » by default. */
  ask?: (props: { data: Data; first: Inputs }) => JSX.Element
}

/** How deep a step is in other steps' scaffolds: 0 for the exercise itself. */
const ScaffoldDepth = createContext(0)

/** The mistake that decides what follows, and those the answer comes from, then the others, that the final question offers. */
type Diagnosis<Data, Inputs, Computed = Nothing> = {
  path: 'tell' | 'hint' | 'scaffold'
  /** The mistake that decides the path, and its place in the list, to tell when it comes back. */
  first?: { mistake: Mistake<Data, Inputs, Computed>; index: number }
  found: Offered<Data, Inputs, Computed>[]
  others: Offered<Data, Inputs, Computed>[]
}

/**
 * The feedback of a step that remediates by its frequent mistakes, from the first one the answer comes from:
 * `tell`, what is wrong at once, then the question again;
 * `hint`, a pointer to it, then the question again, and if it comes back right after, the scaffold;
 * anything else, the scaffold, the right solution built step by step, then the question again,
 * and once right, which mistake the first answer came from, then its tip:
 * only for the exercise itself, not for a step of another one's scaffold, so that an exercise asks it once.
 * The step says what its mistakes are and what the coach says of each; the remediation only orders them.
 * A step that needs nothing of the kind writes its `feedback` itself.
 *
 * @example
 * feedback: remediation({
 *   answer: (data) => ({ length: computeLength(data) }),
 *   mistakes: ({ data }) => [
 *     {
 *       when: ({ length }) => length.isEqual(computeLength(data).negate()),
 *       hint: 'Une longueur peut-elle être négative ?',
 *       label: "J'ai gardé la racine carrée négative",
 *       tip: 'Compare ta réponse aux côtés de la figure.',
 *     },
 *   ],
 *   scaffold: (props) => <BackToTheorem triangle={props.data}><props.Again /></BackToTheorem>,
 * })
 */
export function remediation<Data, Inputs, Computed = Nothing>(
  spec: RemediationSpec<Data, Inputs, Computed>,
): (ctx: FeedbackProps<Data, Inputs, Computed>) => JSX.Element {
  return (ctx) => {
    // A step of another one's scaffold leaves the final question to the exercise: one per exercise is enough.
    const depth = useContext(ScaffoldDepth)
    const diagnosis = createMemo(() => (ctx.correct ? undefined : diagnose(spec, ctx)), {
      name: 'remediation-diagnosis',
    })
    // A hinted mistake again at once: the hint didn't help, the scaffold will.
    const path = () => {
      const found = diagnosis()?.path
      return found === 'hint' && ctx.attempts.at(-1)?.note === 'hint' ? 'scaffold' : found
    }
    // What the answer is remembered as, for the next: a told mistake by its place, to tell when it comes back.
    const note = () => (path() === 'tell' ? `tell:${diagnosis()?.first?.index}` : path())
    const repeated = () => ctx.attempts.at(-1)?.note === note()
    const first = ctx.inputs
    const Again: ScaffoldProps<Data, Inputs, Computed>['Again'] = (attrs) => (
      <ScaffoldDepth value={depth}>
        <ctx.Self {...attrs} note="scaffold">
          <Show
            when={depth === 0 && diagnosis()?.found.length ? diagnosis() : undefined}
            fallback={ctx.next}
          >
            {(found) => (
              <FinalQuestion
                ask={
                  spec.ask?.({ data: ctx.data, first }) ?? (
                    <p>D'où venait ta première réponse{' '}?</p>
                  )
                }
                found={found().found}
                others={found().others}
              >
                {ctx.next}
              </FinalQuestion>
            )}
          </Show>
        </ctx.Self>
      </ScaffoldDepth>
    )
    const Scaffold = dynamic(() => {
      const own = diagnosis()?.first?.mistake.scaffold
      return path() === 'scaffold' && own ? own : spec.scaffold
    })
    return (
      <Show when={!ctx.correct}>
        <Switch>
          <Match when={path() === 'scaffold'}>
            <ScaffoldDepth value={depth + 1}>
              <Scaffold {...ctx} Again={Again} />
            </ScaffoldDepth>
          </Match>
          <Match when={diagnosis()?.first?.mistake}>
            {(mistake) => (
              <>
                <Coach>
                  {(() => {
                    const m = mistake()
                    if (m.tell !== undefined) return show(repeated() && m.again ? m.again : m.tell)
                    return m.hint === undefined ? undefined : show(m.hint)
                  })()}
                </Coach>
                <ctx.Self note={note()} />
              </>
            )}
          </Match>
        </Switch>
      </Show>
    )
  }
}

async function diagnose<Data, Inputs, Computed = Nothing>(
  spec: RemediationSpec<Data, Inputs, Computed>,
  ctx: FeedbackProps<Data, Inputs, Computed>,
): Promise<Diagnosis<Data, Inputs, Computed>> {
  // Everything is read before the first await, after which a step's props are no longer tracked.
  const inputs = ctx.inputs
  const answer = spec.answer(ctx.data)
  const mistakes = spec.mistakes(ctx)
  const [gives, givesAnswer] = await Promise.all([
    Promise.all(mistakes.map(async (mistake) => mistake.when(inputs))),
    // A told mistake isn't checked: it may be right within a rounding, as the answer is.
    Promise.all(
      mistakes.map(async (mistake) => mistake.tell === undefined && mistake.when(answer)),
    ),
  ])
  const index = mistakes.findIndex((_, i) => gives[i] && !givesAnswer[i])
  const mistake = mistakes[index]
  const offered = (i: number) => mistakes[i]!.tell === undefined && !givesAnswer[i]
  const found = mistakes.filter((_, i) => gives[i] && offered(i)) as Offered<
    Data,
    Inputs,
    Computed
  >[]
  const others = mistakes.filter((_, i) => !gives[i] && offered(i)) as Offered<
    Data,
    Inputs,
    Computed
  >[]
  if (!mistake) return { path: 'scaffold', found, others }
  const path =
    mistake.tell !== undefined ? 'tell' : mistake.hint !== undefined ? 'hint' : 'scaffold'
  return { path, first: { mistake, index }, found, others }
}

/**
 * Asks the student which frequent mistake their first answer came from,
 * once they have found the right one through the scaffold: the choices are what they would say they did, shuffled,
 * the mistakes it comes from first, then others, four in all;
 * knowing how to solve it, they compare rather than guess.
 * Every mistake the answer comes from is right, as several can give the same answer.
 * After a wrong pick, the coach says which it was and gives its tip; after a right one, the tip of the mistake picked;
 * then what follows, its children.
 */
function FinalQuestion<Data, Inputs, Computed = Nothing>(props: {
  ask: JSX.Element
  found: Offered<Data, Inputs, Computed>[]
  others: Offered<Data, Inputs, Computed>[]
  children?: JSX.Element
}) {
  const offered = () => [...props.found, ...props.others].slice(0, 4)
  const source = () => props.found[0]!
  return (
    <MultipleChoice
      prompt={props.ask}
      choices={new Map(offered().map((mistake, i) => [String(i), mistake.label]))}
      grade={(selection) => [...selection].every((key) => Number(key) < props.found.length)}
      single
      shuffle
      feedback={(ctx) => (
        <>
          <Show when={!ctx.correct}>
            <Coach>
              Non, c'était plutôt{' '}: «{' '}
              <Markdown class="" inline value={source().label} />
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
  isVector(a) ? isVector(b) && a.isEqual(b) : !isVector(b) && a.isEqual(b, error)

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
