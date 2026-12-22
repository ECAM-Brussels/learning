import type { SkillId } from '@learning/skills'
import { query } from '@solidjs/router'
import { allKeyed } from 'es-toolkit'
import { omit, type Component } from 'solid-js'
import { isHidden, readHiddenProps, type Grader, type Hidden } from './hidden'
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
 *       <Attempt>{tex`f'(x) =`} {ctx.inputs.attempt}</Attempt>
 *     </>
 *   ),
 *   grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.f.diff()),
 * })
 *
 * // In a page:
 * <Derivative id="derivee-1" f="x^3 - 2x" />
 */
/** A step's data as a page gives it: a field the step lists in `hidden.fields` may be kept on the server (`server$`). */
type MaybeHidden<D> = { [K in keyof D]: D[K] | Hidden<D[K]> }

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
  const compute =
    step.compute &&
    ({
      asked: step.compute.asked && query(step.compute.asked, `${kind}-asked`),
      answered: step.compute.answered && query(step.compute.answered, `${kind}-answered`),
    } as typeof step.compute)
  const StepComponent: Component<
    {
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
      /** The server function that grades with what the page hides (`server$`): the build writes it, never a page. */
      grader?: Grader
    } & Pick<StepConfig<S, B, A>, 'class' | 'feedback' | 'children' | 'options' | 'onChange'> &
      (MaybeHidden<InferShape<S['data']>> | DataSource<InferShape<S['data']>>)
  > = (props) => {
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
        const data = ('data' in props ? props.data : omit(props, ...stepProps)) as object
        return readHiddenProps(data).data as InferShape<S['data']>
      },
    } as DataSource<InferShape<S['data']>>
    const hides = () => {
      if (given.generate || 'data' in props) return false
      const { hides } = readHiddenProps(omit(props, ...stepProps))
      const allowed: readonly string[] = step.hidden?.fields ?? []
      const refused = Object.entries(omit(props, ...stepProps)).filter(
        ([name, value]) => isHidden(value) && !allowed.includes(name),
      )
      if (refused.length > 0) {
        throw new Error(
          `This step can't keep ${refused.map(([name]) => name).join(', ')} on the server: ` +
            `server$ is for the fields its hidden.fields name (${allowed.join(', ') || 'none'})`,
        )
      }
      return hides
    }
    return (
      <StepWithInternals
        {...step}
        {...source}
        compute={compute}
        kind={kind}
        id={props.id}
        solution={props.solution}
        grader={props.grader}
        hides={hides()}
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
  const component = Object.assign(StepComponent, { config: step })
  kinds.set(kind, component)
  return component
}

/**
 * A step made by `createStep`, to be used as a tag or in another step's feedback.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- Any computed data: with unknown, a step's feedback, which reads it, no longer fits. */
export type StepComponent<S extends StepSchema, B = any, A = any> = ReturnType<
  typeof createStep<S, B, A>
>
/* eslint-enable @typescript-eslint/no-explicit-any */
