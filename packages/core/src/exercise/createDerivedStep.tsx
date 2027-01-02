import { dynamic } from '@solidjs/web'
import { createMemo, createRoot, type ComponentProps } from 'solid-js'
import * as v from 'valibot'
import { createStep, type StepComponent } from './createStep'
import { ShapeSchema, type InferShape, type Shape } from './shape'
import {
  isThenable,
  type FreeOfStepProps,
  type MaybeAsync,
  type StepConfig,
  type StepSchema,
  type TypesOf,
} from './stepProps'
import { deriveValues } from './values'

/**
 * Same type as `T`, but written as a mapped type so that TypeScript can still use it as a
 * contextual type while `T` is generic (otherwise e.g. callbacks inside `.map()` lose their types).
 * Being a homomorphic mapped type over a type parameter, it distributes over unions.
 */
type Contextual<T> = { [K in keyof T]: T[K] }

/** The values a field takes in any member of a union of data, such as a multiple choice's `answer`. */
type FieldValue<T, K extends PropertyKey> = T extends unknown
  ? K extends keyof T
    ? T[K]
    : never
  : never

/** Each field as it is, or as a promise of it, of any of the values it takes in a union of data. */
type MaybeAsyncFields<T, All = T> = T extends unknown
  ? { [K in keyof T]: T[K] | Promise<FieldValue<All, K>> }
  : never

/**
 * Creates a step from an existing one, with data of its own:
 * `data` builds the existing step's data from the new data,
 * and its prompt, correction and remediation are reused as they are.
 * Use it to adapt an exercise to another context,
 * such as asking for the value of a function at a point with the `Simple` step.
 * `data` must be pure: what is saved, the new data, must give the same question again.
 * A field it returns may be a promise, as what the CAS decides:
 * `answer: vector.areDependent(x, y).then((dependent) => (dependent ? 'yes' : 'no'))`;
 * the question then shows once it is settled.
 *
 * It takes the existing step, then:
 * - `schema`: the new data;
 * - `data`: from the new data to the existing step's;
 * - any prop of the existing step to replace, such as `feedback`,
 *   and its own `name` and `migrations`, which it doesn't take from the existing step:
 *   when that step's inputs change, the derived step needs a migration of its own.
 *
 * @example
 * export const Evaluation = createDerivedStep(Simple, {
 *   schema: { f: 'expr', a: 'expr' },
 *   data: (data) => ({
 *     prompt: <p>Calculez {tex`f(${data.a})`} pour {tex`f(x) = ${data.f}`}.</p>,
 *     label: tex`f(${data.a}) =`,
 *     grade: (attempt) => data.f.subs({ x: data.a }).isEqual(attempt),
 *   }),
 * })
 *
 * // In a page:
 * <Evaluation id="valeur" f="x^2 + 1" a="3" />
 */
export function createDerivedStep<R extends Shape, S extends StepSchema, B, A>(
  // Its config only, so that a step whose props are patched (`patchProps`) still derives.
  component: Pick<StepComponent<S, B, A>, 'config'>,
  {
    schema,
    data: transform,
    ...patch
  }: {
    schema: R
    data: (
      data: InferShape<NoInfer<R>, 'output'>,
    ) => Contextual<MaybeAsyncFields<InferShape<NoInfer<S>['data']>>>
  } & Partial<Omit<StepConfig<{ data: R; inputs: S['inputs'] }, B, A>, 'schema'>>,
) {
  const step = component.config
  type Data = InferShape<S['data'], 'output'>
  const parse = (fields: unknown): Data =>
    v.parse(ShapeSchema(step.schema.data as S['data']), fields)
  /** The base step's data: at once, unless a field is a promise. */
  function fullTransform(data: InferShape<NoInfer<R>, 'output'>): MaybeAsync<Data> {
    // Called before anything is awaited, so that its JSX belongs to the caller's scope.
    const fields = Object.entries(transform(data))
    if (!fields.some(([, value]) => isThenable(value))) return parse(Object.fromEntries(fields))
    return Promise.all(fields.map(async ([name, value]) => [name, await value] as const)).then(
      (settled) => parse(Object.fromEntries(settled)),
    )
  }
  /** The base step's data where nothing shows it, such as in `grade`: the JSX it holds, its prompt for instance, is disposed at once. */
  const computeData = (data: InferShape<NoInfer<R>, 'output'>) =>
    createRoot((dispose) => {
      try {
        return fullTransform(data)
      } finally {
        dispose()
      }
    })
  /** `use` applied to the base step's data, at once when it is. */
  const withData = <T,>(data: InferShape<NoInfer<R>, 'output'>, use: (data: Data) => T) => {
    const computed = computeData(data)
    return isThenable(computed) ? computed.then(use) : use(computed)
  }
  type Derived = { data: R; inputs: S['inputs'] }
  const config: StepConfig<Derived, B, A> = {
    ...step,
    // Its own: what it saves is its data, which the base step's migrations don't read.
    name: undefined,
    migrations: undefined,
    examples: undefined,
    schema: { data: schema, inputs: step.schema.inputs },
    compute:
      step.compute && deriveValues<TypesOf<Derived>, TypesOf<S>, B, A>(step.compute, withData),
    prompt: (props) => {
      const Prompt = dynamic(() => step.prompt)
      const data = createMemo(() => fullTransform(props.data), { name: 'derived-prompt-data' })
      return <Prompt {...props} data={data()} />
    },
    grade: (ctx) => withData(ctx.data, (data) => step.grade({ ...ctx, data })),
    wrongAnswers: step.wrongAnswers && ((data) => withData(data, step.wrongAnswers!)),
    findMistake:
      step.findMistake &&
      ((data, answer) => withData(data, (base) => step.findMistake!(base, answer))),
    skill: (data) => {
      const skill = step.skill
      return typeof skill === 'function' ? withData(data, skill) : skill
    },
    feedback: (props) => {
      const Self: ComponentProps<NonNullable<typeof step.feedback>>['Self'] = (attrs) => {
        const Component = dynamic(() => props.Self)
        return (
          <Component
            {...attrs}
            data={props.data}
            feedback={
              attrs.feedback
                ? (feedbackProps) => {
                    const Patched = dynamic(() => attrs.feedback)
                    const data = createMemo(() => fullTransform(feedbackProps.data), {
                      name: 'derived-self-feedback-data',
                    })
                    return <Patched {...feedbackProps} data={data()} Self={Self} />
                  }
                : undefined
            }
          />
        )
      }
      const Feedback = dynamic(() => step.feedback)
      const data = createMemo(() => fullTransform(props.data), { name: 'derived-feedback-data' })
      return <Feedback {...props} Self={Self} data={data()} />
    },
    ...patch,
  }
  // The derived data's names are checked when createStep runs: R is still generic here.
  return createStep<Derived, B, A>(config as typeof config & FreeOfStepProps<Derived>)
}
