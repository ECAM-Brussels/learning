import type { SkillId } from '@learning/skills'
import { query } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { allKeyed } from 'es-toolkit'
import { omit, type Component } from 'solid-js'
import { kinds } from './registry'
import type { InferShape } from './shape'
import { StepWithInternals } from './step'
import {
  listDataNames,
  stepProps,
  type DataSource,
  type FreeOfStepProps,
  type Nothing,
  type Solution,
  type StepConfig,
  type StepSchema,
} from './stepProps'
import { compileValues } from './values'

/** The attributes every step takes beside its data. */
type StepAttributes<S extends StepSchema, B = Nothing, A = Nothing> = {
  /**
   * Names the exercise on its page, to save its answers: required for an exercise of its own,
   * not for one in a `Sequence` or in another step's feedback.
   * Saved with the answers: never change it once students have answered.
   */
  id?: string
  /** The skill the exercise practises here, instead of the one its step finds. */
  skill?: SkillId
  /**
   * A model answer, such as `{ code }` for `PythonCode`, that a test checks the step accepts:
   * it fails when the grading, or what the page computes for it, goes wrong.
   * The browser's build leaves it out.
   */
  solution?: Solution<S>
} & Pick<StepConfig<S, B, A>, 'class' | 'feedback' | 'children' | 'options' | 'onChange'>

/**
 * A step, as a page places it: `<Factor id="…" expr="x^2 - 1" />`.
 * Its attributes are its data, `Data`, and those of every step (`StepAttributes`).
 * Named, so that an editor shows `Step<{ expr: ExprInput }>` rather than how its attributes are built.
 */
// An interface, which TypeScript names where a type alias of it is written out.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export interface Step<Data, S extends StepSchema = StepSchema, B = Nothing, A = Nothing> {
  (props: StepAttributes<S, B, A> & (Data | DataSource<Data>)): JSX.Element
  config: StepConfig<S, B, A> & NoInfer<FreeOfStepProps<S>>
}

/**
 * Creates a step: a question, its correction, and what follows each answer.
 * Steps are the building blocks of exercises:
 * placed in a page as a tag, its data given as attributes, and placed in other steps' `feedback` to guide a student.
 * Answers are saved with the step's data, its skill and what the student entered.
 *
 * - `schema.data` declares the data of the question, such as the polynomial to factor;
 * - `schema.inputs` declares what the student enters, such as `{ attempt: 'expr' }`;
 * - `prompt` shows the question, `grade` corrects it, and `feedback` says what follows each answer.
 *
 * The step becomes a component, whose attributes are its data, plus:
 * `id` to save the answers (required for an exercise of its own, not inside a `Sequence`),
 * `options`, `feedback` to replace the step's for one page, `children` for what follows a right answer, `class`,
 * and `skill` to fix the skill it practises on this page.
 * Declare steps at module level, never inside a component.
 *
 * @example
 * export const Derivative = createStep({
 *   skill: 'analysis/derivatives',
 *   schema: { data: { f: 'expr' }, inputs: { attempt: 'expr' } },
 *   prompt: (ctx) => (
 *     <>
 *       <p>Calculez la dérivée de {tex`f(x) = ${ctx.data.f}`}.</p>
 *       <Attempt>{tex`f'(x) =`} {ctx.fields.attempt}</Attempt>
 *     </>
 *   ),
 *   grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.f.diff()),
 * })
 *
 * // In a page:
 * <Derivative id="derivee-1" f="x^3 - 2x" />
 */
export function createStep<S extends StepSchema, B = Nothing, A = Nothing>(
  step: StepConfig<S, B, A> & NoInfer<FreeOfStepProps<S>>,
) {
  const taken = stepProps.filter((name) => listDataNames(step.schema.data).includes(name))
  if (taken.length > 0) {
    throw new Error(
      `A step's data can't be named ${taken.join(', ')}: createStep takes these props`,
    )
  }
  const kind = `step-${kinds.size + 1}`
  // Once for the same data and answer: grading computes it, then the feedback once the answer is saved,
  // and `Self` asking the question again. The key is their JSON, an expression's as written.
  const values = step.compute && compileValues(step.compute)
  // `query` returns what each moment returns; only its type says otherwise.
  const compiled =
    values &&
    ({
      asked: values.asked && query(values.asked, `${kind}-asked`),
      answered: values.answered && query(values.answered, `${kind}-answered`),
    } as typeof values)
  const StepComponent = (props: Parameters<Step<InferShape<S['data']>, S, B, A>>[0]) => {
    // No data field can be named generate (`stepProps`): it is always what draws the data.
    const given = props as Partial<DataSource<InferShape<S['data']>>>
    // Getters, read where the step reads them: its props may change, as a step's in a feedback do.
    // One of the two is undefined, which the union says, but not an object of getters.
    const source = {
      get generate() {
        return given.generate
      },
      get data() {
        if (given.generate) return undefined
        // `in` can't tell the data apart from attributes that might be named data.
        return ('data' in props ? props.data : omit(props, ...stepProps)) as InferShape<S['data']>
      },
    } as DataSource<InferShape<S['data']>>
    return (
      <StepWithInternals
        {...step}
        {...source}
        compiled={compiled}
        kind={kind}
        id={props.id}
        solution={props.solution}
        class={props.class ?? step.class}
        skill={props.skill ?? step.skill}
        feedback={props.feedback ?? step.feedback}
        children={props.children ?? step.children}
        options={async (data) => {
          async function getOptions(opt: typeof props.options) {
            if (!opt) return {}
            return typeof opt === 'function' ? await opt(data) : opt
          }
          const { inherited, options } = await allKeyed({
            inherited: getOptions(step.options),
            options: getOptions(props.options),
          })
          return { ...inherited, ...options }
        }}
        onChange={props.onChange ?? step.onChange}
      />
    )
  }
  const component: Step<InferShape<S['data']>, S, B, A> = Object.assign(StepComponent, {
    config: step,
  })
  kinds.set(kind, component)
  return component
}

/**
 * A step whose props are narrowed by a patch, so that they may relate through a type parameter,
 * as `MultipleChoice`'s `answer` names keys of its `choices`.
 * The patch is the props it replaces, typed as the parameter of a function that returns it,
 * given to `patch`; it can only narrow what the step accepts, never widen it, and leaves `data` and `generate` alone.
 *
 * TypeScript keeps a patch's type parameter only through a call that returns a bare component:
 * `patch` is that call, and `patchStep` adds the step's `config` to what it returns.
 *
 * @example
 * type Props<K extends string> = { choices: Record<K, JSX.Element>; answer: NoInfer<K> }
 *
 * export const MultipleChoice = patchStep(createStep({ ... }), (patch) =>
 *   patch(<K extends string>(props: Props<K>) => props),
 * )
 */
export function patchStep<Step extends Component<never> & { config: unknown }, Patched>(
  step: Step,
  narrow: (
    patch: <Patch>(patch: (props: Patch) => Patch) => PatchedStep<Parameters<Step>[0], Patch>,
  ) => Patched,
): Patched & Pick<Step, 'config'> {
  // `patch` returns the step itself, `config` included: only the types change.
  return narrow(() => step as never) as never
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
type AllKeys<T> = T extends unknown ? keyof T : never
type ValueAt<T, K extends PropertyKey> = T extends unknown
  ? K extends keyof T
    ? T[K]
    : never
  : never
/** Every prop a step accepts, at the type it accepts it: a patch can narrow a prop, never widen it. */
type Accepted<P> = { [K in AllKeys<P>]?: ValueAt<P, K> }

/** A patched step's props: the patch applies to data given as props, not to `data` or `generate`. */
type PatchedStep<P, Patch> = (
  props:
    | (DistributiveOmit<P, keyof Patch> & Patch & Accepted<P>)
    | Extract<P, { data: unknown } | { generate: unknown }>,
) => JSX.Element

/**
 * A step made by `createStep`, to be used as a tag or in another step's feedback.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- Any computed data: with unknown, a step's feedback, which reads it, no longer fits. */
export type StepComponent<S extends StepSchema, B = any, A = any> = ReturnType<
  typeof createStep<S, B, A>
>
/* eslint-enable @typescript-eslint/no-explicit-any */
