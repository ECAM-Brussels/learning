import { Coach } from '@learning/components'
import type { JSX } from '@solidjs/web'
import { createMemo, For, Show, type Component } from 'solid-js'
import type { InferShape } from './shape'
import type { MaybeAsync, Merge, Nothing, StepFeedback, StepSchema, StepTypes } from './stepProps'
import { computeEntries, ValueChain } from './values'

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
export type FeedbackValues<Scope, Found = Nothing> = {
  answered<N extends string, V>(
    name: N & Fresh<N, Scope & Found>,
    compute: (scope: Simplify<Scope & Found>) => MaybeAsync<V>,
  ): FeedbackValues<Scope, Simplify<Found & Record<N, V>>>
}

/** A step as `ask` takes it: its data as a page gives it, and its inputs, once answered. */
type AnyStep = { config: { schema: StepSchema } }
type DataInputOf<S extends AnyStep> = InferShape<S['config']['schema']['data']>
type InputsOf<S extends AnyStep> = InferShape<S['config']['schema']['inputs'], 'output'>

/**
 * What follows a case, in order: what the coach says, other steps to answer, then the question again.
 * A step asked with a name binds its inputs under that name, for what follows it.
 * The chain ends with the question asked again, which it doesn't write.
 */
export type Chain<Scope, DataInput> = {
  /** What the coach says. */
  say(text: (scope: Scope) => JSX.Element): Chain<Scope, DataInput>
  /** Another step, about the data it returns; once right, what follows, which reads its inputs as `name`. */
  ask<S extends AnyStep, N extends string = never>(
    step: S,
    data: (scope: Scope) => DataInputOf<S>,
    name?: N & Fresh<N, Scope>,
  ): Chain<[N] extends [never] ? Scope : Simplify<Scope & Record<N, InputsOf<S>>>, DataInput>
  /** The question again, about other data, before what follows: the chain still ends with it as it was asked. */
  again(data: (scope: Scope) => DataInput): Chain<Scope, DataInput>
}

/** A case's examples: the data as a page gives it, with an answer as the student types it, which the case must decide. */
type Example<T extends StepTypes> = Simplify<T['dataInput'] & T['draft']>

/** What the coach says after any wrong answer for which `when` holds, before the guide. */
export type Explanation<Scope, T extends StepTypes> = {
  name: string
  when: (scope: Scope) => MaybeAsync<boolean>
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

/** A guide's chain, which may start with the value it waits for. */
export type GuideChain<Scope, DataInput> = Chain<Scope, DataInput> & {
  /**
   * The guide holds only when this value holds, neither `null`, `undefined` nor `false`,
   * and what follows reads it so narrowed: `g.on('reducible').say(({ reducible }) => …)`.
   */
  on<K extends MayFail<Scope>>(
    name: K,
  ): Chain<
    Simplify<Omit<Scope, K> & Record<K, Exclude<Scope[K], null | undefined | false>>>,
    DataInput
  >
}

/**
 * How to lead the student after a wrong answer: the first guide that holds runs its chain.
 * It holds when `when` does, and when the value its chain starts `on` holds;
 * a guide with neither holds always: put it last.
 */
export type Guide<Scope, T extends StepTypes> = {
  name: string
  when?: (scope: Scope) => MaybeAsync<boolean>
  then: (chain: GuideChain<Scope, T['dataInput']>) => Chain<unknown, T['dataInput']>
  examples: Example<T>[]
}

export type FeedbackSpec<T extends StepTypes, B, A, Found> = {
  /** The values only the feedback needs, after a wrong answer: place it first, as the step's `compute`. */
  compute?: (
    values: FeedbackValues<NoInfer<StepScope<T, B, A>>>,
  ) => FeedbackValues<NoInfer<StepScope<T, B, A>>, Found>
  /** What the coach says after a right answer. */
  correct?: (scope: StepScope<T, B, A>) => JSX.Element
  explain?: Explanation<Simplify<StepScope<T, B, A> & Known<Found>>, T>[]
  guides?: Guide<Simplify<StepScope<T, B, A> & Known<Found>>, T>[]
}

/** A step of a chain, as `then` records it. */
type Op =
  | { kind: 'on'; name: string }
  | { kind: 'say'; text: (scope: object) => JSX.Element }
  | { kind: 'ask'; step: Component<never>; data: (scope: object) => unknown; name?: string }
  | { kind: 'again'; data: (scope: object) => unknown }

/** A chain as it runs: what `then` wrote, in order. */
class Recorder {
  constructor(readonly ops: readonly Op[] = []) {}
  private add(op: Op) {
    return new Recorder([...this.ops, op])
  }
  on(name: string) {
    return this.add({ kind: 'on', name })
  }
  say(text: (scope: object) => JSX.Element) {
    return this.add({ kind: 'say', text })
  }
  ask(step: Component<never>, data: (scope: object) => unknown, name?: string) {
    return this.add({ kind: 'ask', step, data, name })
  }
  again(data: (scope: object) => unknown) {
    return this.add({ kind: 'again', data })
  }
}

/** What a spec is once its types are no longer needed. */
type AnySpec = {
  compute?: (values: ValueChain) => ValueChain
  correct?: (scope: object) => JSX.Element
  explain?: {
    name: string
    when: (scope: object) => MaybeAsync<boolean>
    say: (scope: object) => JSX.Element
    examples: object[]
  }[]
  guides?: {
    name: string
    when?: (scope: object) => MaybeAsync<boolean>
    then: (chain: Recorder) => Recorder
    examples: object[]
  }[]
}

const holds = (value: unknown) => value !== null && value !== undefined && value !== false

/** The cases a wrong answer comes under: the explanations that hold, and the first guide that does, with its chain. */
export type Verdict = {
  /** The step's data, inputs and values, with those of the feedback. */
  scope: Record<string, unknown>
  explanations: string[]
  guide?: { name: string; ops: readonly Op[] }
}

/**
 * Which cases a wrong answer comes under, from the step's data, inputs and values side by side,
 * without rendering anything: what the feedback shows, and what its tests check.
 */
export async function classify(spec: AnySpec, base: Record<string, unknown>): Promise<Verdict> {
  const entries = spec.compute?.(new ValueChain([])).entries ?? []
  const scope = { ...base, ...(await computeEntries(entries, base)) }
  const guides = (spec.guides ?? []).map((guide) => ({
    ...guide,
    ops: guide.then(new Recorder()).ops,
  }))
  const [explained, holding] = await Promise.all([
    Promise.all((spec.explain ?? []).map(async (explanation) => explanation.when(scope))),
    Promise.all(
      guides.map(async ({ when, ops }) => {
        const first = ops[0]
        if (first?.kind === 'on' && !holds(scope[first.name])) return false
        return when ? when(scope) : true
      }),
    ),
  ])
  const guide = guides.find((_, i) => holding[i])
  return {
    scope,
    explanations: (spec.explain ?? []).filter((_, i) => explained[i]).map(({ name }) => name),
    guide: guide && { name: guide.name, ops: guide.ops },
  }
}

/** Renders a chain from its `index`th step: each step asked holds what follows, and the question again ends it. */
function play(
  ops: readonly Op[],
  index: number,
  scope: Record<string, unknown>,
  Self: Component<{ data?: unknown; children?: JSX.Element }>,
): JSX.Element {
  const op = ops[index]
  if (!op) return <Self />
  switch (op.kind) {
    case 'on':
      return play(ops, index + 1, scope, Self)
    case 'say':
      return (
        <>
          <Coach>{op.text(scope)}</Coach>
          {play(ops, index + 1, scope, Self)}
        </>
      )
    case 'ask': {
      const Step = op.step as Component<{
        data: unknown
        children: (answered: { inputs: unknown }) => JSX.Element
      }>
      const { name } = op
      return (
        <Step data={op.data(scope)}>
          {(answered) =>
            play(ops, index + 1, name ? { ...scope, [name]: answered.inputs } : scope, Self)
          }
        </Step>
      )
    }
    case 'again':
      return <Self data={op.data(scope)}>{play(ops, index + 1, scope, Self)}</Self>
  }
}

/** The spec of a feedback made by `feedback`, which its tests read. */
const specs = new WeakMap<object, AnySpec>()

/** The spec of a step's feedback, when `feedback` made it. */
export const findSpec = (feedback: unknown) =>
  typeof feedback === 'function' ? specs.get(feedback) : undefined

/**
 * A step's feedback, written as its cases rather than as JSX:
 * after a wrong answer, each explanation that holds, then the first guide that holds, then the question again.
 * Its values (`compute`) are computed after a wrong answer only.
 * Each case's `examples` are answers it must decide, which `testFeedback` checks.
 *
 * @example
 * feedback: feedback({
 *   compute: (v) => v.answered('reducible', ({ attempt, expr }) => reducibleFactor(attempt, expr)),
 *   explain: [{ name: 'not-equal', when: ({ equal }) => !equal, say: ({ expr }) => <>…</>, examples: […] }],
 *   guides: [
 *     {
 *       name: 'reducible-factor',
 *       then: (g) => g.on('reducible').say(({ reducible }) => <>…</>).again(({ reducible }) => ({ expr: reducible })),
 *       examples: [{ expr: 'x^3 - x', attempt: 'x(x^2 - 1)' }],
 *     },
 *   ],
 * })
 */
export function feedback<T extends StepTypes, B, A, Found = Nothing>(
  spec: FeedbackSpec<T, B, A, Found>,
): StepFeedback<T, B, A> {
  const run = spec as unknown as AnySpec
  const component: StepFeedback<T, B, A> = (ctx) => {
    const scope = () =>
      ({ ...(ctx.data as object), ...ctx.inputs, ...ctx.computed }) as Record<string, unknown>
    const verdict = createMemo(() => (ctx.correct ? undefined : classify(run, scope())), {
      name: 'feedback-verdict',
    })
    return (
      <Show
        when={verdict()}
        fallback={
          <Show when={ctx.correct && run.correct}>
            {(correct) => <Coach>{correct()(scope())}</Coach>}
          </Show>
        }
      >
        {(found) => (
          <>
            <For each={found().explanations}>
              {(name) => (
                <Coach>
                  {run
                    .explain!.find((explanation) => explanation.name === name)!
                    .say(found().scope)}
                </Coach>
              )}
            </For>
            {play(found().guide?.ops ?? [], 0, found().scope, ctx.Self)}
          </>
        )}
      </Show>
    )
  }
  specs.set(component, run)
  return component
}
