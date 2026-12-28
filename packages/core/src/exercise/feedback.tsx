import { Coach } from '@learning/components'
import type { JSX } from '@solidjs/web'
import { createMemo, For, Match, Show, Switch, useContext, type Component } from 'solid-js'
import { FinalQuestion, ScaffoldDepth } from './remediation'
import type { InferShape } from './shape'
import type { MaybeAsync, Merge, Nothing, StepFeedback, StepSchema, StepTypes } from './stepProps'
import { computeEntries, ValueChain, type Shared } from './values'

/** An object type with its intersections merged, as an editor shows it. */
type Simplify<T> = { [K in keyof T]: T[K] } & {}

/** Refuses a name that its scope already holds, naming it, so that a name always means one thing. */
type Fresh<N extends string, Scope> = N extends keyof Scope
  ? { error: `Rename ${N}: a data field, an input or a value is named so` }
  : unknown

/** What every function of a feedback reads: the data's fields, the inputs and the step's values, side by side. */
type StepScope<T extends StepTypes, B, A> = Simplify<T['data'] & T['inputs'] & Merge<B, A>>

/**
 * The values only the feedback needs, computed after a wrong answer only, one at a time, as the step's `compute`:
 * each reads the scope and the values declared before it.
 */
type FeedbackValues<Scope, Found = Nothing> = {
  answered: <N extends string, V>(
    name: N & Fresh<N, Scope & Found>,
    compute: (scope: Simplify<Scope & Found>) => MaybeAsync<V>,
  ) => FeedbackValues<Scope, Simplify<Found & Record<N, V>>>
}

/**
 * Refuses a step whose data field and input share a name, which its cases read side by side:
 * the input would hide the field, whatever their types say.
 */
type Unshared<T extends StepTypes> = [Shared<T['data'], T['inputs']>] extends [never]
  ? unknown
  : {
      error: `Rename the data field or the input ${Shared<T['data'], T['inputs']> & string}: the feedback reads them side by side`
    }

/** A step as `ask` takes it: its data as a page gives it, and its inputs, once answered. */
type AnyStep = { config: { schema: StepSchema } }
type DataInputOf<S extends AnyStep> = InferShape<S['config']['schema']['data']>
type InputsOf<S extends AnyStep> = InferShape<S['config']['schema']['inputs'], 'output'>
/** A step's answer as a chain binds it: its inputs and its values, side by side, as the step's own scope. */
type AnsweredOf<S extends AnyStep> = Simplify<
  InputsOf<S> &
    (S['config'] extends { grade: (ctx: infer C) => unknown }
      ? C extends { computed: infer V }
        ? V
        : unknown
      : unknown)
>

/**
 * What follows a case, in order: what the coach says, what is shown, other steps to answer, then the question again.
 * A step asked with a name binds its inputs and values under that name, for what follows it.
 * The chain ends with the question asked again, which it doesn't write.
 * Its steps are function properties rather than methods, which TypeScript checks strictly:
 * a chain reads only what its scope holds, and `use` takes a fragment only where its scope holds what it reads.
 */
type Chain<Scope, DataInput> = {
  /** What the coach says. */
  say: (text: (scope: Scope) => JSX.Element) => Chain<Scope, DataInput>
  /** What isn't a step nor the coach's, such as a figure to try. */
  show: (content: (scope: Scope) => JSX.Element) => Chain<Scope, DataInput>
  /** Another step, about the data it returns; once right, what follows, which reads its inputs and values as `name`. */
  ask: <S extends AnyStep, N extends string = never>(
    step: S,
    data: (scope: Scope) => DataInputOf<S>,
    name?: N & Fresh<N, Scope>,
  ) => Chain<[N] extends [never] ? Scope : Simplify<Scope & Record<N, AnsweredOf<S>>>, DataInput>
  /** The question again, about other data, before what follows: the chain still ends with it as it was asked. */
  again: (data: (scope: Scope) => DataInput) => Chain<Scope, DataInput>
  /** A chain several steps share (`fragment`), then what follows. */
  use: (fragment: Fragment<Scope>) => Chain<Scope, DataInput>
  /**
   * Ends the chain with what follows the step, rather than the question again:
   * for a correction that the student only reads, such as a calculation shown, or a choice corrected.
   * No final question follows.
   */
  moveOn: () => MovedOn
  /** The chain of the first branch that holds, as the first guide that holds, then what follows. */
  choose: (branches: Branch<Scope, DataInput>[]) => Chain<Scope, DataInput>
  /**
   * `body` for each item of the list, in order, which it reads as `name`, then what follows:
   * `g.each('term', ({ terms }) => terms, (b) => b.ask(Antiderivative, ({ term }) => ({ expr: term })))`.
   * What the body names is its own, for one item.
   */
  each: <N extends string, I>(
    name: N & Fresh<N, Scope>,
    list: (scope: Scope) => MaybeAsync<readonly I[]>,
    body: (chain: Chain<Simplify<Scope & Record<N, I>>, DataInput>) => Chain<unknown, DataInput>,
  ) => Chain<Scope, DataInput>
}

/** A chain ended by `moveOn`, which nothing follows. */
type MovedOn = { readonly movedOn: true }

/** One of the chains `choose` picks from, as a guide without examples, which are its guide's. */
type Branch<Scope, DataInput> = {
  /** What the branch is for, to whoever reads the code: the chain never reads it. */
  name?: string
  when?: (scope: Scope) => MaybeAsync<boolean>
  steps: (chain: GuideChain<Scope, DataInput>) => Chain<unknown, DataInput> | MovedOn
}

/**
 * A chain several steps share, which reads `Scope`, such as a triangle's sides:
 * it can't ask its step again, which differs from one step to another.
 *
 * @example
 * export const backToTheorem = fragment<Triangle>((g) => g.choose([…]))
 */
export type Fragment<Scope> = (chain: Chain<Scope, never>) => Chain<unknown, never>

/** A type written out field by field, for a hover to show them: the scope a fragment of a `.step` file reads. */
export type Expanded<T> = Simplify<T>

export function fragment<Scope>(chain: Fragment<Scope>) {
  return chain
}

/** A case's examples: the data as a page gives it, with an answer as the student types it, which the case must decide. */
type Example<T extends StepTypes> = Simplify<T['dataInput'] & T['draft']>

/** What the coach says after any wrong answer for which `when` holds, or after any without `when`, before the guide. */
type Explanation<Scope, T extends StepTypes> = {
  name: string
  when?: (scope: Scope) => MaybeAsync<boolean>
  say: (scope: Scope) => JSX.Element
  examples: Example<T>[]
}

/**
 * The values `compute` returns, as the cases read them.
 * TypeScript may also infer a value from a case that reads one the feedback doesn't compute, typed `any`:
 * left out, it is refused there, as `NoInfer` would refuse it, which would also hide the others from the cases.
 */
type Known<F> = { [K in keyof F as 0 extends 1 & F[K] ? never : K]: F[K] }

/** The names of the values that may not hold, `null`, `undefined` or `false`, which `on` can wait for. */
type MayFail<Scope> = {
  [K in keyof Scope]: Extract<Scope[K], null | undefined | false> extends never ? never : K
}[keyof Scope] &
  string

/** A guide's chain, which may start with the values it waits for. */
type GuideChain<Scope, DataInput> = Chain<Scope, DataInput> & {
  /**
   * The guide holds only when this value holds, neither `null`, `undefined` nor `false`,
   * and what follows reads it so narrowed: `g.when('reducible').say(({ reducible }) => …)`.
   * With a function, the value is the one it reads from the scope, named so for what follows:
   * `g.when('found', ({ chosen }) => chosen.found)`; it is computed at once, so it can't wait.
   */
  when: {
    <K extends MayFail<Scope>>(
      name: K,
    ): GuideChain<
      Simplify<Omit<Scope, K> & Record<K, Exclude<Scope[K], null | undefined | false>>>,
      DataInput
    >
    <N extends string, V>(
      name: N & Fresh<N, Scope>,
      value: (scope: Scope) => V & (V extends PromiseLike<unknown> ? never : unknown),
    ): GuideChain<Simplify<Scope & Record<N, Exclude<V, null | undefined | false>>>, DataInput>
  }
  /**
   * Adds the values `values` returns to the scope, for what follows,
   * such as the place of a mistake that a case shared by several steps finds (`caseValues`).
   * Unlike `on`, the guide holds whatever they are.
   */
  withValues: <V extends object>(
    values: (scope: Scope) => V & ([keyof V & keyof Scope] extends [never] ? unknown : never),
  ) => GuideChain<Simplify<Scope & V>, DataInput>
}

/**
 * How to lead the student after a wrong answer: the first guide that holds runs its chain.
 * It holds when `when` does, and when the value its chain starts `on` holds;
 * a guide with neither holds always: put it last.
 */
type Guide<Scope, T extends StepTypes> = {
  name: string
  when?: (scope: Scope) => MaybeAsync<boolean>
  steps: (chain: GuideChain<Scope, T['dataInput']>) => Chain<unknown, T['dataInput']> | MovedOn
  examples: Example<T>[]
}

/** What the coach says: a string as it is written, or JSX from the scope, for math or components. */
type Text<Scope> = string | ((scope: Scope) => JSX.Element)

/**
 * A frequent mistake. Whether the answer comes from it is also checked on the right answer, with the values computed for it,
 * as a mistake offered must not give the right answer.
 */
type MistakeBase<Scope, AskedScope, T extends StepTypes> = {
  name: string
  /** Whether the mistake can happen with these data: by default, always. `when` runs only where it can. */
  possible?: (scope: AskedScope) => MaybeAsync<boolean>
  /** Whether these inputs come from it. */
  when: (scope: Scope) => MaybeAsync<boolean>
  examples: Example<T>[]
}

/**
 * What the coach does after an answer that comes from a mistake:
 * - `tell`: says what is wrong at once, `tellAgain` when it comes back right after, then asks again;
 *   for what students wouldn't see themselves, such as a rounding;
 * - `hint`: points at it without naming it, then asks again; if a near miss comes right after, the scaffold;
 * - neither: the scaffold, its own `steps` or the first guide that holds, then the question again,
 *   and once right, the final question, which offers its `description` among the others'.
 */
type Mistake<Scope, AskedScope, T extends StepTypes> = MistakeBase<Scope, AskedScope, T> &
  (
    | {
        tell: Text<Scope>
        /** What the coach says instead when it comes back at once: more concrete, as `tell` didn't help. */
        tellAgain?: Text<Scope>
        hint?: never
        description?: never
        tip?: never
        steps?: never
      }
    | {
        tell?: never
        tellAgain?: never
        hint?: Text<Scope>
        /**
         * The mistake described as the student would say what they did, « J'ai oublié la racine carrée »:
         * the final question offers it among the others'.
         */
        description: Text<Scope>
        /** What the coach says once the student has recognised the mistake, when the answer came from it. */
        tip?: Text<Scope>
        /** The scaffold when the answer comes from it, instead of the first guide that holds. */
        steps?: (
          chain: GuideChain<Scope, T['dataInput']>,
        ) => Chain<unknown, T['dataInput']> | MovedOn
      }
  )

type Cases<T extends StepTypes, B, A, Found> = {
  /** Right answers, written in other ways than the obvious one, which the step must accept. */
  accept?: Example<T>[]
  explain?: Explanation<Simplify<StepScope<T, B, A> & Known<Found>>, T>[]
  /** The scaffold: after a wrong answer, or one from a mistake without `tell` or `hint`. */
  guides?: Guide<Simplify<StepScope<T, B, A> & Known<Found>>, T>[]
  /**
   * What the coach says after a correct answer, when `when` holds:
   * such as a figure drawn with the student's own values, which only a correct answer can draw.
   */
  correct?: {
    when?: (scope: StepScope<T, B, A>) => MaybeAsync<boolean>
    say: Text<StepScope<T, B, A>>
  }
}

export type FeedbackSpec<T extends StepTypes, B, A, Found> = {
  /** The values only the feedback needs, after a wrong answer: place it first, as the step's `compute`. */
  compute?: (
    values: FeedbackValues<NoInfer<StepScope<T, B, A>>>,
  ) => FeedbackValues<NoInfer<StepScope<T, B, A>>, Found>
} & Cases<T, B, A, Found> &
  (
    | { answer?: never; mistakes?: never; ask?: never; scaffold?: never }
    | {
        /** The right answer, as the inputs: a mistake that gives it for these data is not one here. */
        answer: (scope: NoInfer<Simplify<T['data'] & B>>) => T['inputs']
        /**
         * The frequent mistakes, the most frequent first: the first the answer comes from decides what follows.
         * Their scopes don't infer the step's values, which a helper's parameter type would otherwise widen.
         */
        mistakes: Mistake<
          Simplify<NoInfer<StepScope<T, B, A>> & Known<Found>>,
          NoInfer<Simplify<T['data'] & B>>,
          T
        >[]
        /** The final question: « D'où venait ta première réponse ? » by default. */
        ask?: (scope: StepScope<T, B, A>) => JSX.Element
        /**
         * The scaffold of a mistake without its own `steps`, rather than the first guide that holds,
         * when most mistakes lead to the same one, such as the answer checked by differentiating it.
         */
        scaffold?: (
          chain: GuideChain<Simplify<NoInfer<StepScope<T, B, A>> & Known<Found>>, T['dataInput']>,
        ) => Chain<unknown, T['dataInput']> | MovedOn
      }
  )

/** A step of a chain, as `steps` records it. */
type Op =
  | { kind: 'when'; name: string; value?: (scope: object) => unknown }
  | { kind: 'withValues'; values: (scope: object) => object }
  | { kind: 'say'; text: (scope: object) => JSX.Element }
  | { kind: 'moveOn' }
  | { kind: 'show'; content: (scope: object) => JSX.Element }
  | {
      kind: 'each'
      name: string
      list: (scope: object) => MaybeAsync<readonly unknown[]>
      ops: readonly Op[]
    }
  | {
      kind: 'choose'
      branches: {
        name?: string
        when?: (scope: object) => MaybeAsync<boolean>
        ops: readonly Op[]
      }[]
    }
  | { kind: 'ask'; step: Component<never>; data: (scope: object) => unknown; name?: string }
  | { kind: 'again'; data: (scope: object) => unknown }

/** A chain as it runs: what `steps` wrote, in order. */
class Recorder {
  constructor(readonly ops: readonly Op[] = []) {}
  private add(op: Op) {
    return new Recorder([...this.ops, op])
  }
  when(name: string, value?: (scope: object) => unknown) {
    return this.add({ kind: 'when', name, value })
  }
  withValues(values: (scope: object) => object) {
    return this.add({ kind: 'withValues', values })
  }
  say(text: (scope: object) => JSX.Element) {
    return this.add({ kind: 'say', text })
  }
  moveOn() {
    return this.add({ kind: 'moveOn' })
  }
  show(content: (scope: object) => JSX.Element) {
    return this.add({ kind: 'show', content })
  }
  use(fragment: (chain: Recorder) => Recorder) {
    return new Recorder([...this.ops, ...fragment(new Recorder()).ops])
  }
  each(
    name: string,
    list: (scope: object) => MaybeAsync<readonly unknown[]>,
    body: (chain: Recorder) => Recorder,
  ) {
    return this.add({ kind: 'each', name, list, ops: body(new Recorder()).ops })
  }
  choose(
    branches: {
      name?: string
      when?: (scope: object) => MaybeAsync<boolean>
      steps: (chain: Recorder) => Recorder
    }[],
  ) {
    return this.add({
      kind: 'choose',
      branches: branches.map(({ name, when, steps }) => ({
        name,
        when,
        ops: steps(new Recorder()).ops,
      })),
    })
  }
  ask(step: Component<never>, data: (scope: object) => unknown, name?: string) {
    return this.add({ kind: 'ask', step, data, name })
  }
  again(data: (scope: object) => unknown) {
    return this.add({ kind: 'again', data })
  }
}

type AnyText = string | ((scope: object) => JSX.Element)
type AnyChain = (chain: Recorder) => Recorder
type AnyMistake = {
  name: string
  possible?: (scope: object) => MaybeAsync<boolean>
  when: (scope: object) => MaybeAsync<boolean>
  tell?: AnyText
  tellAgain?: AnyText
  hint?: AnyText
  description?: AnyText
  tip?: AnyText
  steps?: AnyChain
  examples: object[]
}

/** What a spec is once its types are no longer needed. */
type AnySpec = {
  compute?: (values: ValueChain) => ValueChain
  accept?: object[]
  explain?: {
    name: string
    when?: (scope: object) => MaybeAsync<boolean>
    say: (scope: object) => JSX.Element
    examples: object[]
  }[]
  guides?: {
    name: string
    when?: (scope: object) => MaybeAsync<boolean>
    steps: AnyChain
    examples: object[]
  }[]
  answer?: (scope: object) => Record<string, unknown>
  correct?: { when?: (scope: object) => MaybeAsync<boolean>; say: AnyText }
  mistakes?: AnyMistake[]
  ask?: (scope: object) => JSX.Element
  scaffold?: AnyChain
}

const holds = (value: unknown) => value !== null && value !== undefined && value !== false

/** Whether a guide or a branch holds: its `when`, and each value its chain starts `on`, in order. */
async function branchHolds(
  when: ((scope: object) => MaybeAsync<boolean>) | undefined,
  ops: readonly Op[],
  scope: Record<string, unknown>,
) {
  let bound = scope
  for (const op of ops) {
    if (op.kind === 'withValues') bound = { ...bound, ...op.values(bound) }
    else if (op.kind !== 'when') break
    else {
      const value = op.value ? op.value(bound) : bound[op.name]
      if (!holds(value)) return false
      bound = { ...bound, [op.name]: value }
    }
  }
  return when ? when(scope) : true
}

/** What the coach does after a wrong answer: says it, hints at it, or the scaffold. */
type Path = 'tell' | 'hint' | 'scaffold'

/** The cases a wrong answer comes under, from which the feedback renders. */
export type Verdict = {
  /** The step's data, inputs and values, with those of the feedback. */
  scope: Record<string, unknown>
  explanations: string[]
  /** The mistake the answer comes from, the first that holds, and what follows from it. */
  mistake?: { name: string; path: Path; repeated: boolean }
  /** The scaffold's guide, when there is a scaffold and the mistake has none of its own. */
  guide?: string
  /** The chain that follows, the scaffold's. */
  ops: readonly Op[]
  /** The mistakes the final question offers: those the answer comes from, then the others. */
  found: string[]
  others: string[]
}

/** The cases a verdict shows, by kind and name, as its tests read them. */
export const listCases = (verdict: Verdict) =>
  [
    ...verdict.explanations.map((name) => `explain:${name}`),
    ...(verdict.mistake ? [`mistake:${verdict.mistake.name}`] : []),
    ...(verdict.guide ? [`guide:${verdict.guide}`] : []),
  ].join(' ')

/** The note an answer is remembered with, for the feedback of the next: a mistake told or hinted at, by name. */
const noteFor = (path: Path, mistake?: string) =>
  path === 'scaffold' ? 'scaffold' : `${path}:${mistake}`

/** The scope of other inputs to the same question: the data, those inputs, and the values computed for them. */
async function scopeAnswer(
  inputs: object,
  base: Record<string, unknown>,
  entries: Parameters<typeof computeEntries>[0],
  computeFor: (inputs: object) => Promise<object>,
) {
  const answered = { ...base, ...inputs, ...(await computeFor(inputs)) }
  return { ...answered, ...(await computeEntries(entries, answered)) }
}

/**
 * Which cases a wrong answer comes under, from the step's data, inputs and values side by side,
 * and the note of the answer before it, without rendering anything: what the feedback shows, and what its tests check.
 */
export async function classify(
  spec: AnySpec,
  base: Record<string, unknown>,
  computeFor: (inputs: object) => Promise<object>,
  previousNote?: string,
): Promise<Verdict> {
  const entries = spec.compute?.(new ValueChain([])).entries ?? []
  const scope = { ...base, ...(await computeEntries(entries, base)) }
  // The right answer with its own values, the step's and the feedback's, to tell which mistakes it would give too.
  const answer = spec.answer && (await scopeAnswer(spec.answer(base), base, entries, computeFor))
  const mistakes = spec.mistakes ?? []
  const guides = (spec.guides ?? []).map((guide) => ({
    ...guide,
    ops: guide.steps(new Recorder()).ops,
  }))
  // A mistake's `when` runs only where it can happen: it may count on what `possible` checks.
  const possible = await Promise.all(
    mistakes.map(async (mistake) => (mistake.possible ? mistake.possible(base) : true)),
  )
  const [explained, guiding, gives, givesAnswer] = await Promise.all([
    Promise.all((spec.explain ?? []).map(async (explanation) => explanation.when?.(scope) ?? true)),
    Promise.all(guides.map(async ({ when, ops }) => branchHolds(when, ops, scope))),
    Promise.all(mistakes.map(async (mistake, i) => (possible[i] ? mistake.when(base) : false))),
    // A told mistake isn't checked: it may be right within a rounding, as the answer is.
    Promise.all(
      mistakes.map(async (mistake, i) =>
        possible[i] && mistake.tell === undefined && answer ? mistake.when(answer) : false,
      ),
    ),
  ])
  const counts = (i: number) => possible[i] && !givesAnswer[i]
  const index = mistakes.findIndex((_, i) => counts(i) && gives[i])
  const mistake = mistakes[index]
  const offered = (i: number) => counts(i) && mistakes[i]!.tell === undefined
  let path: Path = 'scaffold'
  if (mistake?.tell !== undefined) path = 'tell'
  else if (mistake?.hint !== undefined) path = 'hint'
  const repeated = mistake !== undefined && previousNote === noteFor(path, mistake.name)
  // A near miss right after a hint, the same or another: hints didn't help, the scaffold will.
  if (path === 'hint' && previousNote?.startsWith('hint:')) path = 'scaffold'
  const own =
    path === 'scaffold' && mistake
      ? (mistake.steps ?? spec.scaffold)?.(new Recorder()).ops
      : undefined
  const guide = own ? undefined : guides.find((_, i) => guiding[i])
  return {
    scope,
    explanations: (spec.explain ?? []).filter((_, i) => explained[i]).map(({ name }) => name),
    mistake: mistake && { name: mistake.name, path, repeated },
    guide: path === 'scaffold' ? guide?.name : undefined,
    ops: path === 'scaffold' ? (own ?? guide?.ops ?? []) : [],
    found: mistakes.filter((_, i) => offered(i) && gives[i]).map(({ name }) => name),
    others: mistakes.filter((_, i) => offered(i) && !gives[i]).map(({ name }) => name),
  }
}

const show = (text: AnyText | undefined, scope: object) =>
  typeof text === 'function' ? text(scope) : text

type Self = Component<{ data?: unknown; note?: string; children?: JSX.Element }>

/** Where a chain goes back to: its step asked again (`Self`), or what follows the step (`next`), by `moveOn`. */
type Ends = { Self: Self; next: () => JSX.Element }

/**
 * Renders a chain from its `index`th step: each step asked holds what follows,
 * and the question again ends it, followed by `end` once right; `moveOn` ends it with what follows the step instead.
 */
function play(
  ops: readonly Op[],
  index: number,
  scope: Record<string, unknown>,
  to: Ends,
  end: () => JSX.Element,
): JSX.Element {
  const op = ops[index]
  if (!op) return end()
  switch (op.kind) {
    case 'when':
      return play(
        ops,
        index + 1,
        op.value ? { ...scope, [op.name]: op.value(scope) } : scope,
        to,
        end,
      )
    case 'withValues':
      return play(ops, index + 1, { ...scope, ...op.values(scope) }, to, end)
    case 'say':
      return (
        <>
          <Coach>{op.text(scope)}</Coach>
          {play(ops, index + 1, scope, to, end)}
        </>
      )
    case 'show':
      return (
        <>
          {op.content(scope)}
          {play(ops, index + 1, scope, to, end)}
        </>
      )
    case 'each': {
      const Items = () => {
        const items = createMemo(async () => op.list(scope), { name: 'feedback-each' })
        // Each item's chain ends with the next item's, and the last with what follows the list.
        const from = (i: number): JSX.Element =>
          i === items().length
            ? play(ops, index + 1, scope, to, end)
            : play(op.ops, 0, { ...scope, [op.name]: items()[i] }, to, () => from(i + 1))
        return <>{from(0)}</>
      }
      return <Items />
    }
    case 'choose': {
      const rest = ops.slice(index + 1)
      const Chosen = () => {
        const chosen = createMemo(
          async () => {
            const branches = op.branches
            const holding = await Promise.all(
              branches.map(async ({ when, ops }) => branchHolds(when, ops, scope)),
            )
            return branches.find((_, i) => holding[i])?.ops ?? []
          },
          { name: 'feedback-choose' },
        )
        return <>{play([...chosen(), ...rest], 0, scope, to, end)}</>
      }
      return <Chosen />
    }
    case 'ask': {
      const Step = op.step as Component<{
        data: unknown
        children: (answered: { inputs: object; computed: object }) => JSX.Element
      }>
      const { name } = op
      return (
        <Step data={op.data(scope)}>
          {(answered) =>
            play(
              ops,
              index + 1,
              name ? { ...scope, [name]: { ...answered.computed, ...answered.inputs } } : scope,
              to,
              end,
            )
          }
        </Step>
      )
    }
    case 'moveOn':
      return to.next()
    case 'again':
      return <to.Self data={op.data(scope)}>{play(ops, index + 1, scope, to, end)}</to.Self>
  }
}

/** The spec of a feedback made by `feedback`, which its tests read. */
const specs = new WeakMap<object, AnySpec>()

/** The spec of a step's feedback, when `feedback` made it. */
export const findSpec = (feedback: unknown) =>
  typeof feedback === 'function' ? specs.get(feedback) : undefined

/**
 * A step's feedback, written as its cases rather than as JSX.
 * After a wrong answer, each explanation that holds, then:
 * - the first mistake the answer comes from, `tell` or `hint` then the question again;
 * - otherwise the scaffold, the mistake's own `steps`, the feedback's `scaffold` for a mistake, or the first guide that holds,
 *   then the question again,
 *   and once right, when the answer came from a mistake without `tell`, which it came from (`ask`):
 *   only for the exercise itself, not a step of another one's scaffold.
 * Its values (`compute`) are computed after a wrong answer only.
 * Each case's `examples` are answers it must decide, which `listFeedbackTests` checks.
 *
 * @example
 * feedback: feedback({
 *   compute: (v) => v.answered('reducible', ({ attempt, expr }) => reducibleFactor(attempt, expr)),
 *   explain: [{ name: 'not-equal', when: ({ equal }) => !equal, say: ({ expr }) => <>…</>, examples: […] }],
 *   guides: [
 *     {
 *       name: 'reducible-factor',
 *       steps: (g) => g.when('reducible').say(({ reducible }) => <>…</>).again(({ reducible }) => ({ expr: reducible })),
 *       examples: [{ expr: 'x^3 - x', attempt: 'x(x^2 - 1)' }],
 *     },
 *   ],
 * })
 */
export function feedback<T extends StepTypes, B, A, Found = Nothing>(
  spec: FeedbackSpec<T, B, A, Found> & Unshared<T>,
): StepFeedback<T, B, A> {
  const run = spec as unknown as AnySpec
  const component: StepFeedback<T, B, A> = (ctx) => {
    // A step of another one's scaffold leaves the final question to the exercise: one per exercise is enough.
    const depth = useContext(ScaffoldDepth)
    const scope = () =>
      ({ ...(ctx.data as object), ...ctx.inputs, ...ctx.computed }) as Record<string, unknown>
    const verdict = createMemo(
      () =>
        ctx.correct
          ? undefined
          : classify(
              run,
              scope(),
              (inputs) => ctx.computeFor(inputs as T['inputs']),
              ctx.attempts.at(-1)?.note,
            ),
      { name: 'feedback-verdict' },
    )
    const praised = createMemo(
      async () => {
        const correct = run.correct
        if (!ctx.correct || !correct) return false
        return correct.when ? correct.when(scope()) : true
      },
      { name: 'feedback-correct' },
    )
    const offer = (names: string[], found: Record<string, unknown>) =>
      names.map((name) => {
        const mistake = run.mistakes!.find((m) => m.name === name)!
        return {
          label: () => show(mistake.description, found),
          tip: mistake.tip === undefined ? undefined : () => show(mistake.tip, found),
        }
      })
    return (
      <>
        <Show when={praised()}>
          <Coach>{show(run.correct!.say, scope())}</Coach>
        </Show>
        <Show when={verdict()}>
          {(found) => (
            // What it shows, named, for its tests: `explain:…`, then `mistake:…` and `guide:…`.
            <div class="contents" data-cases={listCases(found())}>
              <For each={found().explanations}>
                {(name) => (
                  <Coach>
                    {run
                      .explain!.find((explanation) => explanation.name === name)!
                      .say(found().scope)}
                  </Coach>
                )}
              </For>
              <Switch>
                <Match when={found().mistake?.path === 'tell' || found().mistake?.path === 'hint'}>
                  {(() => {
                    const { name, path, repeated } = found().mistake!
                    const mistake = run.mistakes!.find((m) => m.name === name)!
                    const text =
                      path === 'hint'
                        ? mistake.hint
                        : repeated && mistake.tellAgain
                          ? mistake.tellAgain
                          : mistake.tell
                    return (
                      <>
                        <Coach>{show(text, found().scope)}</Coach>
                        <ctx.Self note={noteFor(path, name)} />
                      </>
                    )
                  })()}
                </Match>
                <Match when={true}>
                  <ScaffoldDepth value={depth + 1}>
                    {play(
                      found().ops,
                      0,
                      found().scope,
                      {
                        Self: ctx.Self,
                        // What follows the step isn't part of its scaffold: its own steps keep their final question.
                        next: () => <ScaffoldDepth value={depth}>{ctx.next}</ScaffoldDepth>,
                      },
                      () => (
                        <ScaffoldDepth value={depth}>
                          <ctx.Self note="scaffold">
                            <Show
                              when={depth === 0 && found().found.length > 0}
                              fallback={ctx.next}
                            >
                              <FinalQuestion
                                ask={
                                  run.ask?.(found().scope) ?? (
                                    <p>D'où venait ta première réponse{'\u202f'}?</p>
                                  )
                                }
                                found={offer(found().found, found().scope)}
                                others={offer(found().others, found().scope)}
                              >
                                {ctx.next}
                              </FinalQuestion>
                            </Show>
                          </ctx.Self>
                        </ScaffoldDepth>
                      ),
                    )}
                  </ScaffoldDepth>
                </Match>
              </Switch>
            </div>
          )}
        </Show>
      </>
    )
  }
  specs.set(component, run)
  return component
}
