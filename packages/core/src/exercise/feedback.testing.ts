import { describe, expect, test } from 'bun:test'
import * as v from 'valibot'
import { NewAnswerSchema, safeParseAnswer } from './answer'
import { classify, findSpec } from './feedback'
import { computeAnswered, settleVerdicts } from './grade'
import { ShapeSchema } from './shape'
import type { StepConfig, StepSchema, TypesOf } from './stepProps'

/** What the tests read of a step, whatever its schema and values. */
type TestedStep<S extends StepSchema, B, A> = {
  config: Pick<StepConfig<S, B, A>, 'schema' | 'grade' | 'compute' | 'feedback' | 'name'>
}
type AnyStep = TestedStep<StepSchema, object, object>

/**
 * Which cases of its step's feedback an example comes under:
 * its data and answer read as the page reads them, then graded, which it must fail, as the feedback's cases follow a wrong answer.
 */
async function classifyExample(step: AnyStep, example: Record<string, unknown>) {
  const { schema } = step.config
  const inputNames = Object.keys(schema.inputs)
  const data = v.parse(
    ShapeSchema(schema.data),
    Object.fromEntries(Object.entries(example).filter(([key]) => !inputNames.includes(key))),
  )
  const state = await safeParseAnswer(
    NewAnswerSchema(schema.inputs),
    Object.fromEntries(Object.entries(example).filter(([key]) => inputNames.includes(key))),
  )
  if (!state.success)
    throw new Error(`The page refuses its answer: ${JSON.stringify(state.issues)}`)
  const inputs = state.output as Record<string, unknown>
  const computed = await computeAnswered<TypesOf<StepSchema>, object, object>(
    step.config,
    data,
    inputs,
  )
  const { correct } = await settleVerdicts(step.config.grade({ data, inputs, computed }))
  if (correct) throw new Error('It is a right answer, which the feedback does not remediate')
  return classify(findSpec(step.config.feedback)!, {
    ...(data as object),
    ...inputs,
    ...computed,
  })
}

// Bun's 5 seconds don't fit an answer that waits for SymAPI several times, slower on CI's runners.
const timeout = 15_000

const show = (example: object) =>
  Object.entries(example)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(', ')

/**
 * Tests a step's feedback, made by `feedback`, on the examples of each of its cases:
 * an explanation's examples must come under it,
 * a mistake's must come from it rather than from another before it, and a guide's lead by it.
 * It asks the SymAPI at SYMAPI_URL, which must be running.
 *
 * @example
 * testFeedback(Factor)
 */
export function testFeedback<S extends StepSchema, B, A>(tested: TestedStep<S, B, A>) {
  // Its types matter no more: the examples are read through its schema.
  const step = tested as unknown as AnyStep
  const spec = findSpec(step.config.feedback)
  if (!spec) throw new Error('Its feedback is not made by feedback({…})')
  describe(`the feedback of ${step.config.name ?? 'the step'}`, () => {
    for (const explanation of spec.explain ?? []) {
      for (const example of explanation.examples) {
        test(
          `explains ${explanation.name} after ${show(example)}`,
          async () => {
            const verdict = await classifyExample(step, example as Record<string, unknown>)
            expect(verdict.explanations).toContain(explanation.name)
          },
          timeout,
        )
      }
    }
    for (const mistake of spec.mistakes ?? []) {
      for (const example of mistake.examples) {
        test(
          `finds ${mistake.name} after ${show(example)}`,
          async () => {
            const verdict = await classifyExample(step, example as Record<string, unknown>)
            expect(verdict.mistake?.name).toBe(mistake.name)
          },
          timeout,
        )
      }
    }
    for (const guide of spec.guides ?? []) {
      for (const example of guide.examples) {
        test(
          `guides by ${guide.name} after ${show(example)}`,
          async () => {
            const verdict = await classifyExample(step, example as Record<string, unknown>)
            expect(verdict.guide).toBe(guide.name)
          },
          timeout,
        )
      }
    }
  })
}
