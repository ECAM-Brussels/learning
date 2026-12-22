import { dynamic } from '@solidjs/web'
import { createMemo, createRoot, type ComponentProps } from 'solid-js'
import * as v from 'valibot'
import { createStep, type StepComponent } from './createStep'
import { ShapeSchema, type InferShape, type Shape } from './shape'
import type { FreeOfStepProps, MaybeAsync, StepProps, StepSchema } from './stepProps'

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

/** Whether a value is a promise, told by its `then`: while a page hydrates, `Promise` is not the global one. */
const isThenable = <T,>(value: T | PromiseLike<T>): value is PromiseLike<T> =>
  typeof (value as { then?: unknown } | null)?.then === 'function'

/**
 * Creates a step from an existing one, with data of its own:
 * `transform` builds the existing step's data from the new data,
 * and its prompt, correction and remediation are reused as they are.
 * Use it to adapt an exercise to another context,
 * such as asking for the value of a function at a point with the `Simple` step.
 * `transform` must be pure: what is saved, the new data, must give the same question again.
 * A field it returns may be a promise, as what the CAS decides:
 * `answer: vector.areDependent(x, y).then((dependent) => (dependent ? 'yes' : 'no'))`;
 * the question then shows once it is settled.
 *
 * - `component`: the existing step;
 * - `schema`: the new data;
 * - `transform`: from the new data to the existing step's;
 * - `patch`: props of the existing step to replace, such as `feedback`.
 *
 * @example
 * export const Evaluation = createDerivedStep(Simple, { f: 'expr', a: 'expr' }, (data) => ({
 *   prompt: <p>Calculez {tex`f(${data.a})`} pour {tex`f(x) = ${data.f}`}.</p>,
 *   label: tex`f(${data.a}) =`,
 *   grade: (attempt) => data.f.subs({ x: data.a }).isEqual(attempt),
 * }))
 *
 * // In a page:
 * <Evaluation id="valeur" f="x^2 + 1" a="3" />
 */
export function createDerivedStep<R extends Shape, S extends StepSchema, B, A>(
  component: StepComponent<S, B, A>,
  schema: R,
  transform: (
    data: InferShape<NoInfer<R>, 'output'>,
  ) => Contextual<MaybeAsyncFields<InferShape<NoInfer<S>['data']>>>,
  patch: Partial<StepProps<{ data: R; inputs: S['inputs'] }, B, A>> = {},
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
  const config: Omit<StepProps<Derived, B, A>, 'data'> = {
    ...step,
    schema: { data: schema, inputs: step.schema.inputs },
    compute: step.compute && {
      asked:
        step.compute.asked &&
        ((ctx) => withData(ctx.data, (data) => step.compute!.asked!({ data }))),
      answered:
        step.compute.answered &&
        ((ctx) => withData(ctx.data, (data) => step.compute!.answered!({ ...ctx, data }))),
    },
    prompt: (props) => {
      const Prompt = dynamic(() => step.prompt)
      const data = createMemo(() => fullTransform(props.data), { name: 'derived-prompt-data' })
      return <Prompt {...props} data={data()} />
    },
    grade: (ctx) => withData(ctx.data, (data) => step.grade({ ...ctx, data })),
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
