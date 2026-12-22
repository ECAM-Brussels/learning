import * as v from 'valibot'
import { NewAnswerSchema, safeParseAnswer, ShapeSchema, StoredStep, type InferShape } from './shape'
import type { MaybeAsync, Merge, StepProps, StepSchema, Verdicts } from './stepProps'

/** The grade of the verdicts, and the mark of each input when there is one for each. */
export async function settleVerdicts(result: MaybeAsync<Verdicts<string>>) {
  const verdicts = await result
  if (typeof verdicts === 'boolean') return { correct: verdicts }
  if (Array.isArray(verdicts)) {
    const settled = await Promise.all(verdicts.map((verdict) => Promise.resolve(verdict)))
    return { correct: settled.every(Boolean) }
  }
  const settled = await Promise.all(
    Object.entries(verdicts).map(
      async ([name, verdict]) => [name, await Promise.resolve(verdict)] as const,
    ),
  )
  const marks = Object.fromEntries(settled)
  return { correct: settled.every(([, verdict]) => verdict), marks }
}

/** What `compute` gives for an answer: what it computes once asked, then once answered, merged. */
export async function computeAnswered<B, A>(
  compute:
    { asked?: (ctx: never) => MaybeAsync<B>; answered?: (ctx: never) => MaybeAsync<A> } | undefined,
  data: unknown,
  inputs: unknown,
): Promise<Merge<B, A>> {
  type Run<R> = (ctx: unknown) => MaybeAsync<R>
  const found = (await (compute?.asked as Run<B> | undefined)?.({ data })) ?? ({} as B)
  const more =
    (await (compute?.answered as Run<A> | undefined)?.({ ...found, data, inputs })) ?? ({} as A)
  return { ...found, ...more }
}

/**
 * Grades an answer to the given question as `grade` would now:
 * `null` when the question or the answer no longer parses with the step's schema.
 */
export async function gradeAnswer<S extends StepSchema, B, A>(
  step: Pick<StepProps<S, B, A>, 'schema' | 'grade' | 'compute'>,
  saved: { data: unknown; state: unknown },
) {
  const data = v.safeParse(ShapeSchema(step.schema.data), saved.data)
  const state = await safeParseAnswer(NewAnswerSchema(step.schema.inputs), saved.state)
  if (!data.success || !state.success) return null
  const result = step.grade({
    data: data.output,
    inputs: state.output as Partial<InferShape<S['inputs']>>,
    computed: await computeAnswered(step.compute, data.output, state.output),
  } as Parameters<typeof step.grade>[0])
  return (await settleVerdicts(result)).correct
}

/**
 * The grade a student gets for these inputs to this question of a step made by `createStep`, for tests:
 * `null` when the page would refuse the answer, or the question doesn't parse.
 *
 * @example
 * expect(await grade(Root, { expr: 'x^2 - 4' }, { attempt: '2' })).toBe(true)
 */
export const grade = <S extends StepSchema, B, A>(
  step: { config: Pick<StepProps<S, B, A>, 'schema' | 'grade' | 'compute'> },
  data: InferShape<S['data']>,
  inputs: InferShape<S['inputs']>,
) => gradeAnswer(step.config, { data, state: inputs })

/**
 * A saved answer to a step made by `createStep`, read through its schema as the page reads it,
 * and graded again with its saved question, as a regrade grades it: whether it parses, and its grade now.
 */
export async function regradeSavedAnswer(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Any step's computed data.
  step: { config: Pick<StepProps<StepSchema, any, any>, 'schema' | 'grade' | 'compute'> },
  saved: StoredStep,
) {
  if (!savedAnswerParses(step, saved)) return { parses: false }
  return { parses: true, correct: await gradeAnswer(step.config, saved) }
}

/**
 * Whether a saved answer parses with its step's schema by itself,
 * without the props its page gives the step, which are left out of what is saved (`omitFromJSON`).
 */
export function savedAnswerParses(
  step: { config: Pick<StepProps<StepSchema>, 'schema'> },
  saved: StoredStep,
) {
  const { schema } = step.config
  return v.safeParse(StoredStep(schema.data, schema.inputs), saved).success
}
