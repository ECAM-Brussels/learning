import * as v from 'valibot'
import { NewAnswerSchema, safeParseAnswer, ShapeSchema, StoredStep, type InferShape } from './shape'
import type {
  Compute,
  MaybeAsync,
  Merge,
  StepProps,
  StepSchema,
  StepTypes,
  TypesOf,
  Verdicts,
} from './stepProps'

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
export async function computeAnswered<T extends StepTypes, B, A>(
  compute: Compute<T, B, A> | undefined,
  data: T['data'],
  inputs: T['inputs'],
): Promise<Merge<B, A>> {
  // Without `asked` or `answered`, `B` or `A` is `Nothing`, which an empty object is.
  const found = compute?.asked ? await compute.asked({ data }) : ({} as B)
  const more = compute?.answered ? await compute.answered({ ...found, data, inputs }) : ({} as A)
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
  // `grade` takes every input, but the answer's schema is partial: an input left empty is missing.
  const inputs = state.output as InferShape<S['inputs'], 'output'>
  return (await gradeParsed(step, data.output, inputs)).correct
}

/** Grades an answer already parsed: what `compute` finds, then `grade`, with the mark of each input when it gives one. */
export async function gradeParsed<S extends StepSchema, B, A>(
  step: Pick<StepProps<S, B, A>, 'grade' | 'compute'>,
  data: TypesOf<S>['data'],
  inputs: TypesOf<S>['inputs'],
) {
  const computed = await computeAnswered(step.compute, data, inputs)
  return settleVerdicts(step.grade({ data, inputs, computed }))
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
