import type { Attempt as AttemptField } from '@learning/components'
import type { SkillId } from '@learning/skills'
import type { JSX } from '@solidjs/web'
import type { Component, ComponentProps } from 'solid-js'
import type { Migration } from './migrate'
import type { Options } from './options'
import type { InferShape, RawShape, Shape } from './shape'
import type { StoredStep } from './storedStep'
import type { ComputeValues } from './values'

export type MaybeAsync<T> = T | Promise<T>

/** Whether a value is a promise, told by its `then`: while a page hydrates, `Promise` is not the global one. */
export const isThenable = <T>(value: T | PromiseLike<T>): value is PromiseLike<T> =>
  typeof (value as { then?: unknown } | null)?.then === 'function'

/**
 * Where a step's data comes from: `data`, as the schema's `data` describes it,
 * or `generate`, which draws it, possibly at random:
 * it is called once, and the data saved with the first answer is used afterwards.
 */
export type DataSource<D> =
  { data: D; generate?: undefined } | { generate: () => MaybeAsync<D>; data?: undefined }

/** Whether a step's data is drawn by `generate`, rather than written. */
export const isDrawn = (source: { generate?: unknown }) => source.generate !== undefined

/** A step's data as written, or drawn by `generate`. */
export const resolveData = <D>(source: DataSource<D>): MaybeAsync<D> =>
  source.generate ? source.generate() : source.data

/** Whether an answer is right: `undefined`, when the CAS can't tell, doesn't make it right. */
type Verdict = MaybeAsync<boolean | undefined>

/**
 * What `grade` returns: a verdict, a list of verdicts that must all hold,
 * or a verdict for each input, which the `Attempt` of that input marks (`<ctx.Attempt field="b">`).
 */
export type Verdicts<K extends string> = Verdict | Verdict[] | Record<K, Verdict>

export type StepSchema = { inputs: RawShape; data: Shape }

/**
 * A step's model answer, as its inputs take it, such as `{ code }` for `PythonCode`.
 * A test grades it on every page that gives one (`apps/ecam/solutions.test.tsx`);
 * the browser's build leaves it out, so that students can't read it.
 */
export type Solution<S extends StepSchema> = InferShape<S['inputs']>

/** A wrong answer a step knows: the `mistake` its feedback should name, and what it names (`named`). */
type WrongAnswer<D> = {
  mistake: string
  answer: D
  named: () => Promise<string | undefined>
}

/**
 * The props a step made by `createStep` takes for itself, besides its data:
 * a step's data can't use these names, or the prop would never reach it.
 */
export const stepProps = [
  'id',
  'class',
  'feedback',
  'data',
  'children',
  'options',
  'onChange',
  'skill',
  'solution',
  'generate',
] as const

/** The names of a step's data that `createStep` takes as its own props: none, unless by mistake. */
type TakenNames<S extends StepSchema> = Extract<
  S['data'] extends readonly RawShape[]
    ? S['data'][number] extends infer U
      ? U extends RawShape
        ? keyof U
        : never
      : never
    : S['data'] extends RawShape
      ? keyof S['data']
      : never,
  (typeof stepProps)[number]
>

/** The names of a step's data: its fields, a valibot object's entries, or those of each shape of a list. */
export function listDataNames(shape: Shape): string[] {
  if (Array.isArray(shape)) return (shape as RawShape[]).flatMap(listDataNames)
  if ('kind' in shape && shape.kind === 'schema') {
    return 'entries' in shape ? Object.keys(shape.entries as object) : []
  }
  return Object.keys(shape)
}

/** Fails to compile a step whose data takes a name of `stepProps`, naming the field. */
export type FreeOfStepProps<S extends StepSchema> = [TakenNames<S>] extends [never]
  ? unknown
  : Record<
      `Rename the data field ${TakenNames<S>}: createStep takes it as a prop of every step`,
      never
    >

/**
 * An earlier answer to the same question in a conversation, as `feedback` remembers it (`ctx.attempts`):
 * what the student entered, whether it was right,
 * and `note`, a word the feedback gave it when asking again, `<ctx.Self note="near" />`, such as how it was remediated.
 */
export type Attempt<Inputs = Record<string, unknown>> = {
  inputs: Inputs
  correct: boolean
  note?: string
}

/** An answer to a step with its data, as a page gives it and as the student types it. */
type StepExample<T extends StepTypes> = T['dataInput'] & T['draft']

/** What a step computes when it has no `compute`: no key, so that `computed` merges with what it computes. */
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type -- An object without keys is what it means.
export type Nothing = Record<never, never>

/** `A` over `B`, as `{ ...b, ...a }` merges them: what `compute` gives once answered. */
export type Merge<B, A> = Omit<B, keyof A> & A

/**
 * What `feedback` receives, for a step whose data and answer are `Data` and `Inputs` (as parsed),
 * so that a helper can write a step's feedback, as `remediation` does in `@learning/exercises`.
 */
export type FeedbackProps<Data, Inputs, Computed = Nothing> = {
  data: Data
  /** What the step computes once asked and once answered (`compute`), such as what SymAPI finds, merged. */
  computed: Computed
  inputs: Inputs
  correct: boolean
  /**
   * What the step computes for other inputs to the same question, such as the right answer's:
   * a mistake is tried on the right answer with its own values, not with the student's.
   */
  computeFor: (inputs: Inputs) => Promise<Computed>
  /** The earlier answers to the same question in this conversation, the first first: each `Self` remembers the one before it. */
  attempts: readonly Attempt<Inputs>[]
  /**
   * The same question again, with the same data: place it at the end of a remediation.
   * Its props replace the step's, `data` included:
   * `<ctx.Self data={{ expr: factor }}>` asks the same question about other data,
   * as `Factor` does to have a factor of the answer factored first,
   * and its children follow once that is answered, such as `<ctx.Self />` to come back.
   * `note` is remembered with this answer, for the feedback of the next one (`attempts`).
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The step's own props, which a helper can't name.
  Self: Component<{ note?: string; children?: JSX.Element; data?: any }>
  /**
   * What follows the step once answered correctly, its `children`, to show it elsewhere, such as after a wrong answer.
   */
  next: JSX.Element
}

/**
 * A step's `feedback`, named so that `feedback({…})` reads the step's types from where it is placed.
 */
export type StepFeedback<T extends StepTypes, B, A> = (
  props: Omit<FeedbackProps<T['data'], T['inputs'], NoInfer<Merge<B, A>>>, 'Self'> & {
    /** {@inheritDoc FeedbackProps.Self} */
    Self: Component<
      Partial<StepBaseProps<T, NoInfer<B>, NoInfer<A>>> & { data?: T['dataInput']; note?: string }
    >
  },
) => JSX.Element

/**
 * The types of a step's data and answer, read once from its schema:
 * `data` and `inputs` as `prompt`, `grade` and `feedback` receive them,
 * `dataInput` as a page gives the data, and `draft` as the fields hold the answer.
 */
export type StepTypes = {
  data: unknown
  dataInput: unknown
  inputs: Record<string, unknown>
  draft: Record<string, unknown>
  /** The names of the inputs, from the schema: while it is generic, TypeScript can't read them from `inputs`. */
  inputNames: string
}

export type TypesOf<S extends StepSchema> = {
  data: InferShape<S['data'], 'output'>
  dataInput: InferShape<S['data']>
  inputs: InferShape<S['inputs'], 'output'>
  draft: InferShape<S['inputs']>
  inputNames: keyof S['inputs'] & string
}

/** The names of a step's inputs, which `Attempt`, `state.set` and a verdict for each input take. */
type InputName<T extends StepTypes> = T['inputNames']

/**
 * What a step's values compile to (`compileValues`): `asked` from the data, `answered` once the student answers,
 * each returning the values of its moment, `B` and `A`.
 */
export type Compute<T extends StepTypes, B, A> = {
  asked?: (ctx: { data: T['data'] }) => MaybeAsync<B>
  answered?: (
    ctx: Omit<NoInfer<B>, 'data' | 'inputs'> & { data: T['data']; inputs: T['inputs'] },
  ) => MaybeAsync<A>
}

type StepBaseProps<T extends StepTypes, B = Nothing, A = Nothing> = {
  /**
   * The skill of the graph (`@learning/skills`) the exercise practises, saved with every answer.
   * A function finds it from the data, such as whether an equation is linear or quadratic;
   * it may ask the CAS, and it runs in the browser when an answer is saved.
   * A fixed skill wins over a `SkillContext` around the step, a function's answer only when it is within it.
   *
   * @example
   * skill: async (data) => ((await data.expr.degree()) === 1 ? 'algebra/linear-equations' : 'algebra/quadratic-equations')
   */
  skill?: SkillId | ((data: T['data']) => MaybeAsync<SkillId | undefined>)
  /**
   * The step's name, saved with its answers, such as `math/algebra/Factor`: never change it.
   * An answer saved under another name is to another exercise, which a page put in its place:
   * the student finds the new question, and the old answer is kept apart.
   */
  name?: string
  /**
   * How to read what earlier versions of the step saved, one migration from each version to the next:
   * add one to rename, remove or reinterpret a field of the data or of the answer.
   * Each answer is saved with the version that saved it, and migrated whenever it is read.
   *
   * @example
   * // Version 2 renamed the input `answer` to `attempt`.
   * migrations: [({ data, state: { answer, ...state } }) => ({ data, state: { ...state, attempt: answer } })]
   */
  migrations?: readonly Migration[]
  /**
   * The wrong answers the step knows from its data, each with the mistake its feedback names for it,
   * as `PythonCode` reads them in its checks: the model answers' test (`solutions.test.tsx`)
   * checks that each is graded wrong, and that the feedback names its mistake.
   */
  wrongAnswers?: (data: T['data']) => MaybeAsync<WrongAnswer<T['draft']>[]>
  /** What the feedback names as the mistake of a wrong answer, if any, as `PythonCode`'s coach says it: its tests read it. */
  findMistake?: (data: T['data'], answer: T['draft']) => MaybeAsync<string | undefined>
  /**
   * Answers that the step's tests try (`listModuleFeedbackTests`), each its data and its inputs, as typed:
   * `accept` are right, `refuse` wrong, and `mistakes` wrong, each named by the feedback as one of `names`.
   * They stay out of the browser's build. A step whose feedback `feedback({…})` makes gives its examples there.
   */
  examples?: {
    accept?: StepExample<T>[]
    refuse?: StepExample<T>[]
    mistakes?: { example: StepExample<T>; names: (data: T['data']) => string[] }[]
  }
  /**
   * Classes added to the exercise's frame.
   */
  class?: string
  /**
   * Whether an answer is right, from the data and what the student entered.
   * It returns a boolean, a promise of one, or a list of them, which must all be true,
   * or one for each input, by its name, every input given one: each `<ctx.Attempt field="…">` then shows its own mark.
   *
   * @example
   * grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.expr.diff())
   * grade: (ctx) => [ctx.inputs.attempt.isEqual(ctx.data.expr), ctx.inputs.attempt.isFactored()]
   * grade: (ctx) => ({ alpha: ctx.inputs.alpha.isEqual(2), beta: ctx.inputs.beta.isEqual(-1) })
   */
  grade: (ctx: {
    data: T['data']
    inputs: T['inputs']
    /** {@inheritDoc FeedbackProps.computed} */
    computed: NoInfer<Merge<B, A>>
  }) => MaybeAsync<Verdicts<InputName<T>>>
  /**
   * What the step computes, such as what SymAPI finds, rather than an async memo in its prompt or feedback:
   * a chain of named values, each a function of one flat scope, the data's fields and the values before it.
   * `asked` values read the data, once per question, and `prompt`, `help` and `skill` can read them as `computed`;
   * `answered` values also read the inputs, computed again after each answer,
   * and `grade` and `feedback` read both, which then share one computation; a regrade computes them again.
   * A value's name can't be one of the data's, the inputs' or an earlier value's.
   * Place it right after `schema`: TypeScript infers its types before the functions that read them,
   * provided each of them is written in place, as an arrow or a call such as `feedback({…})`:
   * pass a function declared elsewhere through an arrow, `feedback: (ctx) => PartsFeedback(ctx)`,
   * or TypeScript checks it before the values are known, and finds none.
   *
   * @example
   * compute: (v) => v
   *   .asked('found', ({ expr }) => expr.findIntegrationTechnique())
   *   .answered('right', ({ u, found }) => u.isEqual(found?.u ?? 0)),
   */
  compute?: ComputeValues<T, B, A>
  /**
   * What the student sees: the statement and the fields to answer in.
   * `props.data` is the data, and `props.fields` holds a field for each input, to place in the JSX.
   * `props.draft` reads and sets what has been entered, for custom fields.
   *
   * @example
   * prompt: (ctx) => (
   *   <>
   *     <p>Calculez la dérivée de {tex`${ctx.data.f}`}.</p>
   *     <Attempt>{tex`f'(x) =`} {ctx.fields.attempt}</Attempt>
   *   </>
   * )
   */
  prompt: (props: {
    data: T['data']
    /** What `compute.asked` found. */
    computed: NoInfer<B>
    fields: Record<InputName<T>, JSX.Element>
    /**
     * `Attempt` from `@learning/components`, whose `field` names one of the step's inputs,
     * for a `grade` that gives a verdict for each.
     *
     * @example
     * <ctx.Attempt field="alpha">{tex`\alpha=`}{ctx.fields.alpha}</ctx.Attempt>
     */
    Attempt: Component<
      Omit<ComponentProps<typeof AttemptField>, 'field'> & {
        field?: InputName<T>
      }
    >
    /**
     * What the student entered: the saved answer, the current draft, and a function to change it.
     */
    draft: {
      saved?: Partial<T['draft']>
      current: Partial<T['draft']>
      set: <K extends InputName<T>>(
        key: K,
        value: T['draft'][K] | ((prev: T['draft'][K] | undefined) => T['draft'][K]),
      ) => void
      correct?: boolean
      /** Whether the answer can't be changed: submitted without a resubmission allowed, or read-only. */
      readOnly: boolean
    }
    /**
     * An input's value as its field holds it, how to change it, and whether it can't be changed,
     * as a field of the prompt's own takes them, such as a point to drag:
     * TypeScript refuses a field whose value isn't the input's.
     *
     * @example
     * <PointInput {...ctx.bind('attempt')} boundingBox={[-5, 5, 5, -5]} />
     */
    bind: <K extends InputName<T>>(
      name: K,
    ) => {
      value: T['draft'][K] | undefined
      onChange: (value: T['draft'][K]) => void
      readOnly: boolean
    }
  }) => JSX.Element
  /**
   * Help the student may ask for while the step awaits an answer, with the button « Aide »,
   * shown under the step: the choices for `u` of a substitution, a reminder of the rule.
   * Asking for it counts as a wrong attempt on an exercise's first step, for mastery (`getMyMastery`),
   * as the teachers decided: the help gives part of the answer away.
   * It may hold other steps, but no `Self`.
   *
   * @example
   * help: (ctx) => <Coach>Cherche une fonction dont la dérivée apparaît en facteur dans {tex`${ctx.data.expr}`}.</Coach>
   */
  help?: (props: { data: T['data']; computed: NoInfer<B> }) => JSX.Element
  /**
   * What the fields hold before the student types, from the data:
   * for instance code to complete, as `PythonCode`'s `initialCode` does.
   */
  initialState?: (data: T['data']) => Partial<T['draft']>
  /**
   * What is shown after an answer:
   * `props.correct` tells whether it was right.
   * It can contain anything, other steps included, which makes the exercise a conversation:
   * after a wrong answer, ask simpler questions, then the same one again with `props.Self`.
   * By default, a check mark tells whether the answer was right.
   *
   * @example
   * feedback: (ctx) => (
   *   <Show when={!ctx.correct}>
   *     <Coach>Commence par factoriser le numérateur.</Coach>
   *     <Factor expr={ctx.data.numerator}>
   *       <ctx.Self />
   *     </Factor>
   *   </Show>
   * )
   */
  feedback?: StepFeedback<T, B, A>
  /**
   * What follows the step, shown only once it is answered correctly:
   * for instance the next step of a conversation.
   * A function receives the data, the student's answer and the step's values (`computed`), to pass them on.
   *
   * @example
   * <Root expr={ctx.data.expr}>
   *   {(rootCtx) => <FactorFromRoot root={rootCtx.inputs.root} />}
   * </Root>
   */
  children?:
    | JSX.Element
    | ((props: {
        data: T['data']
        inputs: T['inputs']
        computed: NoInfer<Merge<B, A>>
        /** Whether the student gave a wrong answer first, once or more. */
        neededHelp: boolean
      }) => JSX.Element)
  /**
   * Called with the saved steps of the exercise whenever they change.
   */
  onChange?: (exercise: Record<number, StoredStep | null | undefined>) => void
  /**
   * Options of the exercise, such as `allowResubmissions` or `readOnly`, or a function of the data giving them.
   * Those of `ExerciseOptions` around it apply too.
   *
   * @example
   * options={{ allowResubmissions: true, showFeedback: new Date('2026-12-15') }}
   */
  options?: Options | ((data: T['data']) => MaybeAsync<Options>)
}

/** What only the platform gives a step, never a page. */
export type StepInternals<S extends StepSchema> = {
  /**
   * Which step made by `createStep` this is, which it sets itself:
   * the page marks it with `data-step`, for tests that check which step comes next (`converse`).
   */
  kind?: string
  /** The earlier answers to the same question in this conversation, which `Self` passes on. */
  attempts?: readonly Attempt<TypesOf<S>['inputs']>[]
}

export type StepProps<S extends StepSchema, B = Nothing, A = Nothing> = StepBaseProps<
  TypesOf<NoInfer<S>>,
  B,
  A
> &
  DataSource<TypesOf<NoInfer<S>>['dataInput']> & { schema: S }

/** What `createStep` takes: a step's props, but its data, which each use gives. */
export type StepConfig<S extends StepSchema, B = Nothing, A = Nothing> = StepBaseProps<
  TypesOf<NoInfer<S>>,
  B,
  A
> & { schema: S }
