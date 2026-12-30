import * as v from 'valibot'
import { NewAnswerSchema, safeParseAnswer } from './answer'
import { migrateSaved } from './migrate'
import { ShapeSchema, type InferShape } from './shape'
import type {
  Compute,
  MaybeAsync,
  Merge,
  StepConfig,
  StepSchema,
  StepTypes,
  TypesOf,
  Verdicts,
} from './stepProps'
import { StoredStep } from './storedStep'
import { compileValues, type ComputeValues } from './values'

/** The grade of the verdicts, and the mark of each input when there is one for each. */
export async function settleVerdicts(result: MaybeAsync<Verdicts<string>>) {
  const verdicts = await result
  if (typeof verdicts === 'boolean' || verdicts === undefined) return { correct: verdicts === true }
  if (Array.isArray(verdicts)) {
    const settled = await Promise.all(verdicts.map((verdict) => Promise.resolve(verdict)))
    return { correct: settled.every(Boolean) }
  }
  const settled = await Promise.all(
    Object.entries(verdicts).map(
      async ([name, verdict]) => [name, (await Promise.resolve(verdict)) === true] as const,
    ),
  )
  const marks = Object.fromEntries(settled)
  return { correct: settled.every(([, verdict]) => verdict), marks }
}

/** What grading needs of a step: `grade`, and its values, compiled already when `createStep` cached them. */
type Grading<S extends StepSchema, B, A> = Pick<StepConfig<S, B, A>, 'grade' | 'compute'> & {
  compiled?: Compute<TypesOf<S>, B, A>
}

/** What `compute` gives for an answer: what it computes once asked, then once answered, merged. */
export async function computeAnswered<T extends StepTypes, B, A>(
  step: { compute?: ComputeValues<T, B, A>; compiled?: Compute<T, B, A> },
  data: T['data'],
  inputs: T['inputs'],
): Promise<Merge<B, A>> {
  const compute = step.compiled ?? (step.compute && compileValues(step.compute))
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
  step: Grading<S, B, A> & Pick<StepConfig<S, B, A>, 'schema'>,
  saved: { data: unknown; state: unknown },
) {
  const data = v.safeParse(ShapeSchema(step.schema.data), saved.data)
  const state = await safeParseAnswer(NewAnswerSchema(step.schema.inputs), saved.state)
  if (!data.success || !state.success) return null
  return (await gradeParsed(step, data.output, state.output)).correct
}

/** Grades an answer already parsed: what `compute` finds, then `grade`, with the mark of each input when it gives one. */
export async function gradeParsed<S extends StepSchema, B, A>(
  step: Grading<S, B, A>,
  data: TypesOf<S>['data'],
  inputs: TypesOf<S>['inputs'],
) {
  const computed = await computeAnswered<TypesOf<S>, B, A>(step, data, inputs)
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
  step: { config: Pick<StepConfig<S, B, A>, 'schema' | 'grade' | 'compute'> },
  data: InferShape<S['data']>,
  inputs: InferShape<S['inputs']>,
) => gradeAnswer(step.config, { data, state: inputs })

/**
 * A saved answer to a step made by `createStep`, read through its schema as the page reads it,
 * and graded again with its saved question, as a regrade grades it: whether it parses, and its grade now.
 */
export async function regradeSavedAnswer<S extends StepSchema, B, A>(
  step: { config: Pick<StepConfig<S, B, A>, 'schema' | 'grade' | 'compute' | 'migrations'> },
  row: StoredStep,
) {
  if (!savedAnswerParses(step, row)) return { parses: false }
  const saved = migrateSaved(step.config.migrations, row)
  return { parses: true, correct: await gradeAnswer(step.config, saved) }
}

/**
 * Whether a saved answer parses with its step's schema by itself,
 * without the props its page gives the step, which are left out of what is saved (`omitFromJSON`).
 */
export function savedAnswerParses(
  step: { config: Pick<StepConfig<StepSchema>, 'schema' | 'migrations'> },
  saved: StoredStep,
) {
  const { schema, migrations } = step.config
  return v.safeParse(StoredStep(schema.data, schema.inputs), migrateSaved(migrations, saved))
    .success
}
