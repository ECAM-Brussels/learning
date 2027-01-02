import { Coach } from '@learning/components'
import type { JSX } from '@solidjs/web'
import { createMemo, Show, useContext, type Component } from 'solid-js'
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
 * Refuses a step whose data field and input share a name, which its branches read side by side:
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
/**
 * A step's answer as a chain binds it: its inputs and its values, side by side, as the step's own scope,
 * and whether the student gave a wrong answer to it first (`neededHelp`).
 * How many they gave would depend on how the step guides them, which its caller must not know.
 */
type AnsweredOf<S extends AnyStep> = Simplify<
  InputsOf<S> &
    (S['config'] extends { grade: (ctx: infer C) => unknown }
      ? C extends { computed: infer V }
        ? V
        : unknown
      : unknown) & { neededHelp: boolean }
>

/**
 * How a chain ends, which says where the student goes next:
 * `goBack`, back to the question, asked again; `moveOn`, what follows the step;
 * `mistake`, the question asked again, then, once right, which frequent mistake the answer came from.
 */
type Closing = 'goBack' | 'moveOn' | 'mistake'

/** How a branch that is no frequent mistake closes. */
type Plain = Exclude<Closing, 'mistake'>

/** A chain that ends with `closing`, which nothing follows. */
type Closed<C extends Closing = Closing> = { readonly closed: C }

/**
 * What a feedback's `steps` return. Written as their type, `steps: (f): FeedbackEnd => …`, as `.step` files compile,
 * it lets TypeScript type the step without reading them, so that two steps may ask each other.
 */
export type FeedbackEnd = Closed<Plain>

/** What follows a correct answer: what the coach says and shows. Another exercise is the step's `children`. */
type Reaction<Scope> = {
  say: (text: (scope: Scope) => JSX.Element) => Reaction<Scope>
  show: (content: (scope: Scope) => JSX.Element) => Reaction<Scope>
}

/**
 * What the coach does after a wrong answer, in order: what it says, what is shown, other steps to answer,
 * and the branches it chooses between, until a closing command says where the student goes next.
 * A step asked with a name binds its inputs and values under that name, for what follows it.
 * Its steps are function properties rather than methods, which TypeScript checks strictly:
 * a chain reads only what its scope holds, and `use` takes a fragment only where its scope holds what it reads.
 */
type Chain<Scope, DataInput, Ex = never> = {
  /** What the coach says. */
  say: (text: (scope: Scope) => JSX.Element) => Chain<Scope, DataInput, Ex>
  /** What stands below the coach's bubble, at full width: a worked solution, or a figure to try. */
  show: (content: (scope: Scope) => JSX.Element) => Chain<Scope, DataInput, Ex>
  /** Another step, about the data it returns; once right, what follows, which reads its inputs and values as `name`. */
  ask: <S extends AnyStep, N extends string = never>(
    step: S,
    data: (scope: Scope) => DataInputOf<S>,
    name?: N & Fresh<N, Scope>,
  ) => Chain<
    [N] extends [never] ? Scope : Simplify<Scope & Record<N, AnsweredOf<S>>>,
    DataInput,
    Ex
  >
  /**
   * This same step about other data, such as a factor of the answer to factor first; once right, what follows.
   * `ask` can't take the step it is written in, whose type TypeScript would lose: a fragment with a declared scope
   * asks it when what follows reads its answer.
   */
  askSelf: (data: (scope: Scope) => DataInput) => Chain<Scope, DataInput, Ex>
  /**
   * A chain several steps share (`fragment`), then what follows.
   * With `data`, the fragment reads what it returns and nothing else, as a step asked does.
   */
  use: {
    (fragment: Fragment<Scope>): Chain<Scope, DataInput, Ex>
    <Given extends object>(
      fragment: Fragment<Given>,
      data: (scope: Scope) => Given,
    ): Chain<Scope, DataInput, Ex>
  }
  /**
   * `use` for a chain written in place, which reads what `data` returns, whose type it takes:
   * `use compareSides { side: 'AB' }` in a `.step` file.
   */
  useWith: <Given extends object>(
    data: (scope: Scope) => Given,
    // It may ask the step itself (`askSelf`), as what stands around it may.
    chain: (chain: Chain<Given, DataInput>) => Chain<unknown, DataInput>,
  ) => Chain<Scope, DataInput, Ex>
  /**
   * `body` for each item of the list, in order, which it reads as `name`, then what follows:
   * `g.each('term', ({ terms }) => terms, (b) => b.ask(Antiderivative, ({ term }) => ({ expr: term })))`.
   * What the body names is its own, for one item.
   */
  each: <N extends string, I>(
    name: N & Fresh<N, Scope>,
    list: (scope: Scope) => MaybeAsync<readonly I[]>,
    body: (
      chain: Chain<Simplify<Scope & Record<N, I>>, DataInput, Ex>,
    ) => Chain<unknown, DataInput, Ex>,
  ) => Chain<Scope, DataInput, Ex>
  /**
   * The steps of the first branch that holds, `if`, `else if`, `else` in a `.step` file, then what follows;
   * a branch that closes, by `goBack`, `moveOn` or `mistake`, ends the chain there.
   */
  choose: (branches: Branch<Scope, DataInput, Ex>[]) => Chain<Scope, DataInput, Ex>
  /**
   * The first branch that holds, each of which closes, the last holding always (`else`):
   * a chain of branches that says, for every answer, where the student goes next.
   */
  cases: (
    branches: [...Branch<Scope, DataInput, Ex, Closed<Plain>>[], Otherwise<Scope, DataInput, Ex>],
  ) => Closed<Plain>
  /** Back to the question, asked again, then what follows the step once right. */
  goBack: () => Closed<'goBack'>
  /**
   * What follows the step, rather than the question again:
   * for a correction that the student only reads, such as a calculation shown, or a choice corrected.
   */
  moveOn: () => Closed<'moveOn'>
  /**
   * The question again, then, once right, which frequent mistake the answer came from,
   * its branch's `description` offered among the others', then its `tip`, and what follows the step:
   * the branch is a frequent mistake, which the student learns to recognise.
   */
  mistake: () => Closed<'mistake'>
}

/** What a branch is: a frequent mistake, whose chain ends with `.mistake()`, or any other. */
type Branch<Scope, DataInput, Ex, Ends = Chain<unknown, DataInput, Ex> | Closed<Plain>> =
  MistakeBranch<Scope, DataInput, Ex> | PlainBranch<Scope, DataInput, Ex, Ends>

type BranchBase<Scope, DataInput, Ex, Ends> = {
  /**
   * What the branch is, `ratio`, which `previous.is('ratio')` reads after an answer it took,
   * and its examples' tests name.
   */
  name?: string
  /** Whether the branch holds; with neither `when` nor a value its chain waits for, it always does. */
  when?: (scope: Scope) => MaybeAsync<boolean>
  steps: (chain: BranchChain<Scope, DataInput, Ex>) => Ends
  /** Answers that must take this branch, with the data as a page gives it, and `previous`, the branch taken before. */
  examples?: Ex[]
}

type PlainBranch<Scope, DataInput, Ex, Ends> = BranchBase<Scope, DataInput, Ex, Ends> & {
  // Refused as a function that returns `never` rather than as `never`, which loses the type of the `scope`
  // of a mistake branch that spreads a helper's branch and adds its own `possible`.
  possible?: (scope: Scope) => never
  description?: never
  tip?: never
}

/**
 * A frequent mistake: the branch of the answers that come from it, which ends with `.mistake()`.
 * Whether an answer comes from it is also checked on the right answer, with the values computed for it:
 * a mistake that gives the right answer for these data is none here, neither taken nor offered.
 */
type MistakeBranch<Scope, DataInput, Ex> = BranchBase<Scope, DataInput, Ex, Closed<'mistake'>> & {
  name: string
  when: (scope: Scope) => MaybeAsync<boolean>
  /** Whether the mistake can happen with these data: by default, always. `when` runs only where it can. */
  possible?: (scope: Scope) => MaybeAsync<boolean>
  /**
   * The mistake described as the student would say what they did, « J'ai oublié la racine carrée »:
   * once right, the student finds it among the others'.
   */
  description: Text<Scope>
  /** What the coach says once the student has recognised the mistake, when the answer came from it. */
  tip?: Text<Scope>
}

/** The last branch of `cases`, which holds whatever the answer: `else` in a `.step` file. */
type Otherwise<Scope, DataInput, Ex> = PlainBranch<Scope, DataInput, Ex, Closed<Plain>> & {
  when?: never
}

/**
 * A chain several steps share, which reads `Scope`, such as a triangle's sides:
 * it never closes, as what follows it is the step's own, which differs from one step to another.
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

/**
 * An example of a branch or of the feedback: the data as a page gives it, with an answer as the student types it,
 * and `previous`, the name of the branch the answer before it took, when the branch reads it.
 */
type Example<T extends StepTypes> = Simplify<T['dataInput'] & T['draft'] & { previous?: string }>

/**
 * The values `compute` returns, as the branches read them.
 * TypeScript may also infer a value from a branch that reads one the feedback doesn't compute, typed `any`:
 * left out, it is refused there, as `NoInfer` would refuse it, which would also hide the others from the branches.
 */
type Known<F> = { [K in keyof F as 0 extends 1 & F[K] ? never : K]: F[K] }

/** The names of the values that may not hold, `null`, `undefined` or `false`, which `when` can wait for. */
type MayFail<Scope> = {
  [K in keyof Scope]: Extract<Scope[K], null | undefined | false> extends never ? never : K
}[keyof Scope] &
  string

/** The scope where `name` holds, each of its alternatives narrowed apart, as `Omit` would merge them. */
type Narrowed<Scope, K extends keyof Scope> = Scope extends unknown
  ? Simplify<Omit<Scope, K> & Record<K, Exclude<Scope[K], null | undefined | false>>>
  : never

/** A branch's chain, which may start with the values it waits for. */
type BranchChain<Scope, DataInput, Ex = never> = Chain<Scope, DataInput, Ex> & {
  /**
   * The branch holds only when this value holds, neither `null`, `undefined` nor `false`,
   * and what follows reads it so narrowed: `g.when('reducible').say(({ reducible }) => …)`.
   * With a function, the value is the one it reads from the scope, named so for what follows:
   * `g.when('found', ({ chosen }) => chosen.found)`; it is computed at once, so it can't wait.
   * A function may also read the value of that name, `g.when('reducible', ({ reducible }) => reducible)`,
   * as `.step` files compile `if reducible`, so that the editor gives its type there.
   */
  when: {
    <K extends MayFail<Scope>>(
      name: K,
      read?: (scope: Scope) => unknown,
    ): BranchChain<Narrowed<Scope, K>, DataInput, Ex>
    <N extends string, V>(
      name: N & Fresh<N, Scope>,
      value: (scope: Scope) => V & (V extends PromiseLike<unknown> ? never : unknown),
    ): BranchChain<Simplify<Scope & Record<N, Exclude<V, null | undefined | false>>>, DataInput, Ex>
  }
  /**
   * Adds the values `values` returns to the scope, for what follows, whatever they are:
   * `part = f` at the start of a branch in a `.step` file,
   * or the place of a mistake that a diagnosis finds, `with { part } from diagnose(…)` (`pickData`).
   * Unlike `when`, the branch holds whatever they are.
   */
  withValues: <V extends object>(
    values: (scope: Scope) => V & ([keyof V & keyof Scope] extends [never] ? unknown : never),
  ) => BranchChain<Simplify<Scope & V>, DataInput, Ex>
}

/** What the coach says: a string as it is written, or JSX from the scope, for math or components. */
type Text<Scope> = string | ((scope: Scope) => JSX.Element)

/** The branches the answer before this one took, from the outermost, and whether it closed with `mistake`. */
type Previous = {
  readonly cases: readonly string[]
  readonly mistake: boolean
  /** Whether the answer before took the branch named `name`: `previous is ratio` in a `.step` file. */
  is: (name: string) => boolean
}

/**
 * The frequent mistake this answer comes from, the first whose branch holds, with the values its branch adds,
 * such as where it was made (`part`): `undefined` when it comes from none.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Each mistake adds values of its own, which no one type names.
type FoundMistake = { readonly name: string; readonly [value: string]: any }

/** What a feedback adds to the step's scope: the answer before this one, and the mistake this one comes from. */
type History = { previous: Previous; mistake: FoundMistake | undefined }

export type FeedbackSpec<T extends StepTypes, B, A, Found> = {
  /** The values only the feedback needs, after a wrong answer: place it first, as the step's `compute`. */
  compute?: (
    values: FeedbackValues<NoInfer<StepScope<T, B, A>>>,
  ) => FeedbackValues<NoInfer<StepScope<T, B, A>>, Found>
  /** Right answers, written in other ways than the obvious one, which the step must accept. */
  accept?: Example<T>[]
  /** Wrong answers that the feedback must take, when no branch of it is named for them. */
  examples?: Example<T>[]
  /**
   * What the coach does after a wrong answer, until a closing command (`goBack`, `moveOn` or `mistake`)
   * says where the student goes next, as every path through it must.
   * Its scope adds the answer before this one (`previous`) and the mistake this one comes from (`mistake`).
   */
  steps: (
    chain: BranchChain<
      Simplify<StepScope<T, B, A> & Known<Found> & History>,
      T['dataInput'],
      Example<T>
    >,
  ) => Closed<Plain>
  /**
   * What the coach says and shows after a correct answer, when `when` holds: `(f) => f.say(…).show(…)`,
   * such as the worked solution, or a figure drawn with the student's own values, which only a correct answer can draw.
   */
  correct?: {
    when?: (scope: StepScope<T, B, A>) => MaybeAsync<boolean>
    steps: (chain: Reaction<StepScope<T, B, A>>) => Reaction<StepScope<T, B, A>>
  }
} & (
  | { answer?: never; question?: never }
  | {
      /** The right answer, as the inputs: a mistake that gives it for these data is none here. */
      answer: (scope: NoInfer<Simplify<T['data'] & B>>) => T['inputs']
      /** The final question: « D'où venait ta première réponse ? » by default. */
      question?: (scope: StepScope<T, B, A>) => JSX.Element
    }
)

/** A step of a chain, as `steps` records it. */
type Op =
  | { kind: 'when'; name: string; value?: (scope: object) => unknown }
  | { kind: 'withValues'; values: (scope: object) => object }
  | { kind: 'say'; text: (scope: object) => JSX.Element }
  | { kind: 'show'; content: (scope: object) => JSX.Element }
  | {
      kind: 'each'
      name: string
      list: (scope: object) => MaybeAsync<readonly unknown[]>
      ops: readonly Op[]
    }
  | { kind: 'use'; data: (scope: object) => object; ops: readonly Op[] }
  | { kind: 'choose'; branches: readonly RecordedBranch[] }
  | { kind: 'ask'; step: Component<never>; data: (scope: object) => unknown; name?: string }
  | { kind: 'askSelf'; data: (scope: object) => unknown }
  | { kind: 'goBack' }
  | { kind: 'moveOn' }
  | { kind: 'mistake' }

type AnyText = string | ((scope: object) => JSX.Element)

/** A branch as its chain records it. */
type RecordedBranch = {
  name?: string
  when?: (scope: object) => MaybeAsync<boolean>
  possible?: (scope: object) => MaybeAsync<boolean>
  description?: AnyText
  tip?: AnyText
  examples?: object[]
  ops: readonly Op[]
}

type AnyBranch = Omit<RecordedBranch, 'ops'> & { steps: (chain: Recorder) => Recorder }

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
  show(content: (scope: object) => JSX.Element) {
    return this.add({ kind: 'show', content })
  }
  use(fragment: (chain: Recorder) => Recorder, data?: (scope: object) => object) {
    const { ops } = fragment(new Recorder())
    return data ? this.add({ kind: 'use', data, ops }) : new Recorder([...this.ops, ...ops])
  }
  useWith(data: (scope: object) => object, chain: (chain: Recorder) => Recorder) {
    return this.use(chain, data)
  }
  each(
    name: string,
    list: (scope: object) => MaybeAsync<readonly unknown[]>,
    body: (chain: Recorder) => Recorder,
  ) {
    return this.add({ kind: 'each', name, list, ops: body(new Recorder()).ops })
  }
  choose(branches: AnyBranch[]) {
    return this.add({
      kind: 'choose',
      branches: branches.map(({ steps, ...branch }) => ({
        ...branch,
        ops: steps(new Recorder()).ops,
      })),
    })
  }
  cases(branches: AnyBranch[]) {
    return this.choose(branches)
  }
  ask(step: Component<never>, data: (scope: object) => unknown, name?: string) {
    return this.add({ kind: 'ask', step, data, name })
  }
  askSelf(data: (scope: object) => unknown) {
    return this.add({ kind: 'askSelf', data })
  }
  goBack() {
    return this.add({ kind: 'goBack' })
  }
  moveOn() {
    return this.add({ kind: 'moveOn' })
  }
  mistake() {
    return this.add({ kind: 'mistake' })
  }
}

/** What a spec is once its types are no longer needed. */
type AnySpec = {
  compute?: (values: ValueChain) => ValueChain
  accept?: object[]
  examples?: object[]
  steps: (chain: Recorder) => Recorder
  answer?: (scope: object) => Record<string, unknown>
  correct?: {
    when?: (scope: object) => MaybeAsync<boolean>
    steps: (chain: Recorder) => Recorder
  }
  question?: (scope: object) => JSX.Element
}

const holds = (value: unknown) => value !== null && value !== undefined && value !== false

const closings = new Set<Op['kind']>(['goBack', 'moveOn', 'mistake'])

/** How a branch's chain closes, when it does by itself, not in a branch of its own. */
const findClosing = (ops: readonly Op[]) => {
  const last = ops.at(-1)
  return last && closings.has(last.kind) ? (last.kind as Closing) : undefined
}

/**
 * The scope a branch's steps read when it holds, with the values its chain starts by waiting for or adding,
 * or `undefined` when it doesn't: its `when`, and each value its chain waits for, in order.
 */
async function bindBranch(branch: RecordedBranch, scope: Record<string, unknown>) {
  if (branch.possible && !(await branch.possible(scope))) return undefined
  let bound = scope
  for (const op of branch.ops) {
    if (op.kind === 'withValues') bound = { ...bound, ...op.values(bound) }
    else if (op.kind !== 'when') break
    else {
      const value = op.value ? op.value(bound) : bound[op.name]
      if (!holds(value)) return undefined
      bound = { ...bound, [op.name]: value }
    }
  }
  if (branch.when && !(await branch.when(bound))) return undefined
  return bound
}

/** The values a branch adds to the scope before its steps, such as where its mistake was made, holding or not. */
function addedValues(branch: RecordedBranch, scope: Record<string, unknown>) {
  let added: Record<string, unknown> = {}
  for (const op of branch.ops) {
    if (op.kind === 'withValues') added = { ...added, ...op.values({ ...scope, ...added }) }
    else if (op.kind === 'when' && op.value)
      added = { ...added, [op.name]: op.value({ ...scope, ...added }) }
    else if (op.kind !== 'when') break
  }
  return added
}

/** The branches of the frequent mistakes: those of the feedback's own choices whose chain closes with `mistake`. */
const listMistakes = (ops: readonly Op[]) =>
  ops.flatMap((op) =>
    op.kind === 'choose'
      ? op.branches.filter((branch) => findClosing(branch.ops) === 'mistake')
      : [],
  )

/** The note an answer is remembered with, for the feedback of the next: the branches it took, and how it closed. */
const writeNote = (cases: readonly string[], closing: Closing) => `${cases.join(',')}|${closing}`

/** The answer before this one as `previous` reads it, from its note: none, or one of another feedback, takes no branch. */
function readPrevious(note: string | undefined): Previous {
  const [cases = '', closing] = (note ?? '').split('|')
  const names = closing === undefined || cases === '' ? [] : cases.split(',')
  return {
    cases: names,
    mistake: closing === 'mistake',
    is: (name) => names.includes(name),
  }
}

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

/** What a wrong answer gets, from which the feedback renders. */
export type Verdict = {
  /** The step's data, inputs and values, with those of the feedback, `previous` and `mistake`. */
  scope: Record<string, unknown>
  /** The whole chain of the feedback. */
  ops: readonly Op[]
  /** The named branches the answer takes, from the outermost, as far as they are known before any step is asked. */
  cases: string[]
  /** The mistakes that are none for these data, as they give the right answer too: no branch takes them. */
  excluded: ReadonlySet<RecordedBranch>
  /** The mistakes the final question offers: those the answer comes from, then the others. */
  found: RecordedBranch[]
  others: RecordedBranch[]
}

/** The branches a verdict shows, as its tests read them. */
export const listCases = (verdict: Verdict) => verdict.cases.join(' ')

/** The first branch that holds, `excluded` aside, with the scope its steps read. */
async function chooseBranch(
  branches: readonly RecordedBranch[],
  scope: Record<string, unknown>,
  excluded: ReadonlySet<RecordedBranch>,
) {
  for (const branch of branches) {
    if (excluded.has(branch)) continue
    const bound = await bindBranch(branch, scope)
    if (bound) return { branch, bound }
  }
  return undefined
}

/** The named branches a chain takes, until it closes or asks a step, whose answer what follows may read. */
async function followCases(
  ops: readonly Op[],
  scope: Record<string, unknown>,
  excluded: ReadonlySet<RecordedBranch>,
): Promise<{ cases: string[]; closed: boolean }> {
  let bound = scope
  for (const [i, op] of ops.entries()) {
    if (closings.has(op.kind)) return { cases: [], closed: true }
    if (op.kind === 'ask' || op.kind === 'each') return { cases: [], closed: false }
    if (op.kind === 'withValues') bound = { ...bound, ...op.values(bound) }
    if (op.kind === 'when' && op.value) bound = { ...bound, [op.name]: op.value(bound) }
    if (op.kind === 'use') {
      const { cases } = await followCases(op.ops, { ...op.data(bound) }, excluded)
      if (op.ops.some((inner) => inner.kind === 'ask' || inner.kind === 'each'))
        return { cases, closed: false }
      const rest = await followCases(ops.slice(i + 1), bound, excluded)
      return { cases: [...cases, ...rest.cases], closed: rest.closed }
    }
    if (op.kind !== 'choose') continue
    const chosen = await chooseBranch(op.branches, bound, excluded)
    if (!chosen) continue
    const inner = await followCases(chosen.branch.ops, chosen.bound, excluded)
    const named = [...(chosen.branch.name ? [chosen.branch.name] : []), ...inner.cases]
    if (inner.closed || findClosing(chosen.branch.ops)) return { cases: named, closed: true }
    const rest = await followCases(ops.slice(i + 1), bound, excluded)
    return { cases: [...named, ...rest.cases], closed: rest.closed }
  }
  return { cases: [], closed: false }
}

/**
 * What a wrong answer gets, from the step's data, inputs and values side by side,
 * and the note of the answer before it, without rendering anything: what the feedback shows, and what its tests check.
 */
export async function classify(
  spec: AnySpec,
  base: Record<string, unknown>,
  computeFor: (inputs: object) => Promise<object>,
  previousNote?: string,
): Promise<Verdict> {
  const entries = spec.compute?.(new ValueChain([])).entries ?? []
  const previous = readPrevious(previousNote)
  const scope = { ...base, ...(await computeEntries(entries, base)), previous }
  const ops = spec.steps(new Recorder()).ops
  const mistakes = listMistakes(ops)
  // The right answer with its own values, the step's and the feedback's, to tell which mistakes it would give too.
  const answer =
    spec.answer &&
    mistakes.length > 0 &&
    (await scopeAnswer(spec.answer(base), base, entries, computeFor))
  const [gives, givesAnswer] = await Promise.all([
    Promise.all(mistakes.map(async (branch) => (await bindBranch(branch, scope)) !== undefined)),
    Promise.all(
      mistakes.map(async (branch) =>
        answer ? (await bindBranch(branch, { ...answer, previous })) !== undefined : false,
      ),
    ),
  ])
  // A mistake's `when` runs only where it can happen: it may count on what `possible` checks.
  const possible = await Promise.all(
    mistakes.map(async (branch) => (branch.possible ? branch.possible(scope) : true)),
  )
  const counts = (i: number) => possible[i] && !givesAnswer[i]
  const excluded = new Set(mistakes.filter((_, i) => givesAnswer[i]))
  const found = mistakes.filter((_, i) => counts(i) && gives[i])
  const first = found[0]
  const mistake: FoundMistake | undefined = first && {
    ...addedValues(first, scope),
    name: first.name!,
  }
  const full = { ...scope, mistake }
  return {
    scope: full,
    ops,
    cases: (await followCases(ops, full, excluded)).cases,
    excluded,
    found,
    others: mistakes.filter((_, i) => counts(i) && !gives[i]),
  }
}

const show = (text: AnyText | undefined, scope: object) =>
  typeof text === 'function' ? text(scope) : text

type Self = Component<{ data?: unknown; note?: string; children?: JSX.Element }>

/**
 * Where a chain goes once it closes: its step asked again (`Self`), what follows the step (`next`),
 * or, after a mistake, the final question, then what follows (`recognise`).
 */
type Ends = {
  Self: Self
  /** The step about other data, a question of its own remediation. */
  Part: Self
  next: () => JSX.Element
  recognise: (branch: RecordedBranch | undefined) => JSX.Element
}

/**
 * Renders a chain from its `index`th step: each step asked holds what follows, and a closing command ends it.
 * `cases` are the named branches taken so far, which the note of the question asked again remembers.
 */
function play(
  ops: readonly Op[],
  index: number,
  scope: Record<string, unknown>,
  to: Ends,
  context: {
    cases: readonly string[]
    branch?: RecordedBranch
    excluded: ReadonlySet<RecordedBranch>
  },
  then?: () => JSX.Element,
): JSX.Element {
  const op = ops[index]
  if (!op) return then?.()
  const go = (next: Record<string, unknown> = scope) =>
    play(ops, index + 1, next, to, context, then)
  switch (op.kind) {
    case 'when':
      return go(op.value ? { ...scope, [op.name]: op.value(scope) } : scope)
    case 'withValues':
      return go({ ...scope, ...op.values(scope) })
    case 'say':
      return (
        <>
          <Coach>{op.text(scope)}</Coach>
          {go()}
        </>
      )
    case 'show':
      return (
        <>
          <div class="my-4 empty:hidden [&>p]:my-2">{op.content(scope)}</div>
          {go()}
        </>
      )
    case 'use':
      return play(op.ops, 0, { ...op.data(scope) }, to, context, () => go())
    case 'each': {
      const Items = () => {
        const items = createMemo(async () => op.list(scope), { name: 'feedback-each' })
        // Each item's chain ends with the next item's, and the last with what follows the list.
        const from = (i: number): JSX.Element =>
          i === items().length
            ? go()
            : play(op.ops, 0, { ...scope, [op.name]: items()[i] }, to, context, () => from(i + 1))
        return <>{from(0)}</>
      }
      return <Items />
    }
    case 'choose': {
      const Chosen = () => {
        const chosen = createMemo(() => chooseBranch(op.branches, scope, context.excluded), {
          name: 'feedback-choose',
        })
        const playChosen = (found: NonNullable<ReturnType<typeof chosen>>) =>
          play(
            found.branch.ops,
            0,
            found.bound,
            to,
            {
              ...context,
              cases: [...context.cases, ...(found.branch.name ? [found.branch.name] : [])],
              branch: found.branch,
            },
            // A branch that doesn't close goes on with what follows its choice.
            () => go(),
          )
        return <>{chosen() ? playChosen(chosen()!) : go()}</>
      }
      return <Chosen />
    }
    case 'ask': {
      const Step = op.step as Component<{
        data: unknown
        children: (answered: {
          inputs: object
          computed: object
          neededHelp: boolean
        }) => JSX.Element
      }>
      const { name } = op
      return (
        <Step data={op.data(scope)}>
          {(answered) =>
            go(
              name
                ? {
                    ...scope,
                    [name]: {
                      ...answered.computed,
                      ...answered.inputs,
                      neededHelp: answered.neededHelp,
                    },
                  }
                : scope,
            )
          }
        </Step>
      )
    }
    case 'moveOn':
      return to.next()
    case 'askSelf':
      return <to.Part data={op.data(scope)}>{go()}</to.Part>
    case 'goBack':
      return <to.Self note={writeNote(context.cases, 'goBack')} />
    case 'mistake':
      return (
        <to.Self note={writeNote(context.cases, 'mistake')}>{to.recognise(context.branch)}</to.Self>
      )
  }
}

/** The spec of a feedback made by `feedback`, which its tests read. */
const specs = new WeakMap<object, AnySpec>()

/** The spec of a step's feedback, when `feedback` made it. */
export const findSpec = (feedback: unknown) =>
  typeof feedback === 'function' ? specs.get(feedback) : undefined

/** The branches of a feedback, at every depth of its chain, as its tests read their examples. */
export function listBranches(spec: AnySpec) {
  const found: RecordedBranch[] = []
  const visit = (ops: readonly Op[]) => {
    for (const op of ops) {
      if (op.kind === 'each' || op.kind === 'use') visit(op.ops)
      if (op.kind !== 'choose') continue
      for (const branch of op.branches) {
        found.push(branch)
        visit(branch.ops)
      }
    }
  }
  visit(spec.steps(new Recorder()).ops)
  return found
}

/** The note of an answer that took the branch named `name`, for an example that says which branch came before it. */
export function noteAfter(spec: AnySpec, name: string) {
  const branch = listBranches(spec).find((b) => b.name === name)
  if (!branch) throw new Error(`No branch is named ${name}`)
  return writeNote([name], findClosing(branch.ops) ?? 'goBack')
}

/**
 * A step's feedback, written as what the coach does after a wrong answer, a chain of steps and branches
 * that a closing command ends wherever it goes: `goBack`, the question asked again;
 * `moveOn`, what follows the step; `mistake`, the question again, then, once right, which frequent mistake
 * the answer came from, its `description` among the others', and its `tip`:
 * only for the exercise itself, not a step of another one's remediation, and once per question.
 * Its values (`compute`) are computed after a wrong answer only.
 * Each branch's `examples` are answers it must take, which `listFeedbackTests` checks.
 *
 * @example
 * feedback: feedback({
 *   compute: (v) => v.answered('reducible', ({ attempt, expr }) => reducibleFactor(attempt, expr)),
 *   steps: (f) =>
 *     f.cases([
 *       {
 *         name: 'reducible-factor',
 *         steps: (b) => b.when('reducible').say(({ reducible }) => <>…</>).askSelf(({ reducible }) => ({ expr: reducible })).goBack(),
 *         examples: [{ expr: 'x^3 - x', attempt: 'x(x^2 - 1)' }],
 *       },
 *       { name: 'show', steps: (b) => b.say(() => <>…</>).goBack() },
 *     ]),
 * })
 */
export function feedback<T extends StepTypes, B, A, Found = Nothing>(
  spec: FeedbackSpec<T, B, A, Found> & Unshared<T>,
): StepFeedback<T, B, A> {
  const run = spec as unknown as AnySpec
  const component: StepFeedback<T, B, A> = (ctx) => {
    // A step of another one's remediation leaves the final question to the exercise: one per exercise is enough.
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
    // The question is asked once: after a mistake recognised already, what follows is the final question again.
    const recognised = () => ctx.attempts.some((attempt) => readPrevious(attempt.note).mistake)
    const offer = (branches: RecordedBranch[], found: Record<string, unknown>) =>
      branches.map((branch) => {
        const at = { ...found, ...addedValues(branch, found) }
        return {
          label: () => show(branch.description, at),
          tip: branch.tip === undefined ? undefined : () => show(branch.tip, at),
        }
      })
    // A function, called inside the context: JSX given as an argument would be created at the remediation's depth.
    const back = (content: () => JSX.Element) => (
      <ScaffoldDepth value={depth}>{content()}</ScaffoldDepth>
    )
    return (
      <>
        <Show when={praised()}>
          {play(run.correct!.steps(new Recorder()).ops, 0, scope(), nowhere, {
            cases: [],
            excluded: new Set(),
          })}
        </Show>
        <Show when={verdict()}>
          {(found) => (
            // What it shows, named, for its tests: the branches the answer takes.
            <div class="contents" data-cases={listCases(found())}>
              <ScaffoldDepth value={depth + 1}>
                {play(
                  found().ops,
                  0,
                  found().scope,
                  {
                    Self: (props) => back(() => <ctx.Self {...props} />),
                    Part: (props) => <ctx.Self {...props} />,
                    // What follows the step isn't part of its remediation: its own steps keep their final question.
                    next: () => back(() => ctx.next),
                    recognise: (branch) => {
                      const mistakes = found().found.includes(branch!)
                        ? [branch!, ...found().found.filter((b) => b !== branch)]
                        : found().found
                      return (
                        <Show
                          when={depth === 0 && !recognised() && mistakes.length > 0}
                          fallback={ctx.next}
                        >
                          <FinalQuestion
                            ask={
                              run.question?.(found().scope) ?? (
                                <p>D'où venait ta première réponse{'\u202f'}?</p>
                              )
                            }
                            found={offer(mistakes, found().scope)}
                            others={offer(found().others, found().scope)}
                          >
                            {ctx.next}
                          </FinalQuestion>
                        </Show>
                      )
                    },
                  },
                  { cases: [], excluded: found().excluded },
                )}
              </ScaffoldDepth>
            </div>
          )}
        </Show>
      </>
    )
  }
  specs.set(component, run)
  return component
}

/**
 * What a help's `steps` return. Written as their type, `(h): HelpSteps => …`, as `.step` files compile,
 * it lets TypeScript type the step without reading them, as `FeedbackEnd` does for a feedback.
 * Any chain that isn't closed, told by one of its steps.
 */
export type HelpSteps = { readonly say: unknown }

/** Where a help's chain would go once closed: nowhere, as its question still waits for an answer. */
const nowhere: Ends = {
  Self: () => undefined,
  Part: () => undefined,
  next: () => undefined,
  recognise: () => undefined,
}

/**
 * A step's help (« Aide »), written as the steps of a feedback are, without a closing command:
 * the student hasn't answered yet, and the question stays open above it.
 * It reads the data and the values computed from them, and asks other steps, never its own.
 *
 * @example
 * help: help((h) => h.ask(ChooseU, ({ expr, variable }) => ({ expr, variable, technique: 'parts' })))
 */
export function help<Data, B>(
  steps: (chain: Chain<Simplify<Data & B>, never>) => HelpSteps,
): (ctx: { data: Data; computed: B }) => JSX.Element {
  const { ops } = (steps as unknown as (chain: Recorder) => Recorder)(new Recorder())
  return (ctx) => (
    // Marked for its tests. A step it asks leaves the final question to the exercise, as in a feedback.
    <div class="contents" data-help>
      <ScaffoldDepth value={1}>
        {play(ops, 0, { ...(ctx.data as object), ...(ctx.computed as object) }, nowhere, {
          cases: [],
          excluded: new Set(),
        })}
      </ScaffoldDepth>
    </div>
  )
}
