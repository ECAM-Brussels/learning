import { Coach } from '@learning/components'
import type { FeedbackProps } from '@learning/core'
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
import { equal, findMistakes, ReflectOnMistake, type Mistake, type Value } from './WhichMistake'

/**
 * A mistake of form, named at once before the question is asked again, after « Presque ! »:
 * a rounding, an approximation where the exact value is asked, the calculator in the other unit.
 * Students see nothing wrong in it and would not guess it.
 * It gives the answers `gives`, or those `matches` accepts, such as any rounding to fewer decimals.
 */
export type FormMistake = {
  family: 'form'
  /** What the coach says after « Presque ! », such as « Il faut l'arrondir au dixième. » */
  remark: () => JSX.Element
  /** What the coach says instead when the same mistake comes back at once: more concrete, as the remark didn't help. */
  again?: () => JSX.Element
  gives?: Value[]
  matches?: (answer: Value) => boolean | Promise<boolean>
}

/**
 * A near miss, the square root forgotten or negative, a subtraction the wrong way:
 * a hint after « Presque ! » that points at it without naming it, and one free try;
 * a second near miss in a row goes to the scaffold.
 */
export type NearMistake = Mistake & {
  family: 'near'
  /** « Une longueur peut-elle être négative ? » */
  hint: () => JSX.Element
  /** Whether the answer is this mistake's, for answers that `gives` can't list, such as equations. */
  matches?: (answer: Value) => boolean | Promise<boolean>
}

/** Any other mistake: the scaffold, then the question again, and once right, which mistake it was. */
export type ScaffoldMistake = Mistake & {
  family?: 'scaffold'
  /** Whether the answer is this mistake's, for answers that `gives` can't list, such as equations. */
  matches?: (answer: Value) => boolean | Promise<boolean>
}

export type Remediable = FormMistake | NearMistake | ScaffoldMistake

/** How deep a step is in other steps' scaffolds: 0 for the exercise itself. */
const ScaffoldDepth = createContext(0)

/** What the remediation of an answer is, and the mistakes it comes from, for `ReflectOnMistake`. */
type Diagnosis = {
  family: 'form' | 'near' | 'scaffold'
  /** The mistake of form or the near miss. */
  key?: string
  found: string[]
  offered: Record<string, Mistake>
}

/** What a scaffold receives: the step's feedback, and `Again`, the question asked again at its end. */
export type ScaffoldProps<Data, Inputs> = FeedbackProps<Data, Inputs> & {
  /** The keys of the mistakes the answer comes from, none when it comes from none of them. */
  found: string[]
  /**
   * The question again, which once right asks which mistake the first answer came from, then goes on:
   * `<props.Again />`, or with other data, `<props.Again data={{ ...props.data, figure: true }} />`.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The step's own data, as FeedbackProps' Self takes it.
  Again: Component<{ data?: any }>
}

export type RemediationSpec<Data, Inputs> = {
  /** The student's answer, as the mistakes give it. */
  answer: (ctx: { data: Data; inputs: Inputs }) => Value
  /** The right answer. */
  right: (data: Data) => Value
  /** What is asked, in LaTeX, as the final question names it: « Tu avais d'abord trouvé AB = 7 ». */
  name: (data: Data) => string
  /** How far a number may be from a mistake's and still be it, such as `0.1` for an angle rounded to the tenth. */
  error?: (data: Data) => number
  /**
   * The frequent mistakes, from the most frequent, each in its family (`scaffold` by default):
   * mistakes of form are looked for first, in their order, then the others with `findMistakes`.
   * Name each as the student made it (« J'ai calculé (−3)² = −9 »), with a tip to see it in the exercise's domain.
   */
  mistakes: (data: Data) => Record<string, Remediable>
  /** The right solution built step by step, ending with `props.Again`. */
  scaffold: (props: ScaffoldProps<Data, Inputs>) => JSX.Element
}

/**
 * The feedback of a step that remediates by families of mistakes, as the geometry exercises do:
 * a mistake of form is named (« Presque ! Il faut l'arrondir au dixième. ») and the question asked again,
 * more concretely (`again`) when it comes back at once;
 * a near miss gets a hint, then one free try, and a second near miss in a row goes to the scaffold;
 * anything else goes through the scaffold, the right solution built step by step,
 * then the question again, and once right, which mistake the first answer came from (`ReflectOnMistake`) and its tip:
 * only for the exercise itself, not for a step of another one's scaffold, so that an exercise asks it once.
 * The step only says what its mistakes are and how to build the solution: the families' wording and order are kept here.
 * A step that needs nothing of the kind writes its `feedback` itself.
 *
 * @example
 * feedback: remediation({
 *   answer: (ctx) => ctx.inputs.length,
 *   right: (data) => lengthOf(data),
 *   name: (data) => data.sides[data.missing],
 *   mistakes: mistakesOf,
 *   scaffold: (props) => <BackToTheorem triangle={props.data}><props.Again /></BackToTheorem>,
 * })
 */
export function remediation<Data, Inputs>(
  spec: RemediationSpec<Data, Inputs>,
): (ctx: FeedbackProps<Data, Inputs>) => JSX.Element {
  return (ctx) => {
    // A step of another one's scaffold leaves the final question to the exercise: one per exercise is enough.
    const depth = useContext(ScaffoldDepth)
    const diagnosis = createMemo(
      () => (ctx.correct ? undefined : diagnose(spec, ctx.data, ctx.inputs)),
      { name: 'remediation-diagnosis' },
    )
    // A second near miss in a row: the hint didn't help, the scaffold will.
    const family = () => {
      const found = diagnosis()?.family
      return found === 'near' && ctx.attempts.at(-1)?.note === 'near' ? 'scaffold' : found
    }
    const mistake = () => {
      const key = diagnosis()?.key
      return key === undefined ? undefined : spec.mistakes(ctx.data)[key]
    }
    // What the answer is remembered as, for the next: a mistake of form by its key, to tell when it comes back.
    const note = () => (family() === 'form' ? `form:${diagnosis()?.key}` : family())
    const repeated = () => ctx.attempts.at(-1)?.note === note()
    // The question again is its own step's, at its depth, even though its scaffold shows it.
    const Again: ScaffoldProps<Data, Inputs>['Again'] = (attrs) => (
      <ScaffoldDepth value={depth}>
        <ctx.Self {...attrs} note="scaffold">
          <ReflectOnMistake
            name={spec.name(ctx.data)}
            answer={spec.answer(ctx)}
            mistakes={
              depth === 0 ? (diagnosis() ?? { found: [], offered: {} }) : { found: [], offered: {} }
            }
          >
            {ctx.next}
          </ReflectOnMistake>
        </ctx.Self>
      </ScaffoldDepth>
    )
    const Scaffold = dynamic(() => spec.scaffold)
    return (
      <Show when={!ctx.correct}>
        <Switch>
          <Match when={family() === 'scaffold'}>
            <ScaffoldDepth value={depth + 1}>
              <Scaffold {...ctx} found={diagnosis()?.found ?? []} Again={Again} />
            </ScaffoldDepth>
          </Match>
          <Match when={mistake()}>
            {(found) => (
              <>
                <Coach>
                  Presque{' '}!{' '}
                  {(() => {
                    const m = found()
                    if ('remark' in m) return repeated() && m.again ? m.again() : m.remark()
                    return 'hint' in m ? m.hint() : undefined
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

async function diagnose<Data, Inputs>(
  spec: RemediationSpec<Data, Inputs>,
  data: Data,
  inputs: Inputs,
): Promise<Diagnosis> {
  // Everything is read before the first await, after which a step's props are no longer tracked.
  const answer = spec.answer({ data, inputs })
  const right = spec.right(data)
  const error = spec.error?.(data) ?? 0
  const mistakes = Object.entries(spec.mistakes(data))
  for (const [key, mistake] of mistakes) {
    if (mistake.family !== 'form') continue
    const gives = await Promise.all(
      (mistake.gives ?? []).map((value) => equal(answer, value, error)),
    )
    if (gives.some(Boolean) || (await mistake.matches?.(answer)))
      return { family: 'form', key, found: [], offered: {} }
  }
  const others = Object.fromEntries(
    mistakes.filter(
      (entry): entry is [string, NearMistake | ScaffoldMistake] => entry[1].family !== 'form',
    ),
  )
  const listed = await findMistakes(answer, right, others, { error })
  const tested = await Promise.all(
    Object.entries(others).map(async ([key, mistake]) => (await mistake.matches?.(answer)) && key),
  )
  const matched = tested.filter((key): key is string => typeof key === 'string')
  const found = [...new Set([...listed.found, ...matched])]
  const offered = {
    ...listed.offered,
    ...Object.fromEntries(matched.map((key) => [key, others[key]!])),
  }
  const near = found.length > 0 && found.every((key) => others[key]!.family === 'near')
  return { family: near ? 'near' : 'scaffold', key: near ? found[0] : undefined, found, offered }
}
