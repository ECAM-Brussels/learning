import { expect } from 'bun:test'
import type { Component } from 'solid-js'
import * as v from 'valibot'
import { NewAnswerSchema, safeParseAnswer } from './answer'
import { StepContext } from './context'
import { converse } from './conversation'
import { classify, findSpec, listCases } from './feedback'
import { computeAnswered, settleVerdicts } from './grade'
import { ShapeSchema } from './shape'
import type { StepConfig, StepSchema, TypesOf } from './stepProps'

/** What the tests read of a step, whatever its schema and values. */
type TestedStep<S extends StepSchema, B, A> = {
  config: Pick<StepConfig<S, B, A>, 'schema' | 'grade' | 'compute' | 'feedback' | 'name'>
}
type AnyStep = TestedStep<StepSchema, object, object>

/** An example's data and answer read as the page reads them, then graded, with the scope its feedback reads. */
async function gradeExample(step: AnyStep, example: Record<string, unknown>) {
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
  return { correct, data, scope: { ...(data as object), ...inputs, ...computed } }
}

/**
 * Which cases of its step's feedback an example comes under:
 * its data and answer read as the page reads them, then graded, which it must fail, as the feedback's cases follow a wrong answer.
 */
async function classifyExample(step: AnyStep, example: Record<string, unknown>) {
  const { correct, data, scope } = await gradeExample(step, example)
  if (correct) throw new Error('It is a right answer, which the feedback does not remediate')
  return classify(findSpec(step.config.feedback)!, scope, (inputs) =>
    computeAnswered<TypesOf<StepSchema>, object, object>(step.config, data, inputs),
  )
}

/**
 * An example played as a student would: the step asked with its data, answered as typed,
 * then the cases the page shows, as its feedback names them (`data-cases`).
 */
async function playExample(step: AnyStep, example: Record<string, unknown>, title: string) {
  localStorage.clear()
  const inputNames = Object.keys(step.config.schema.inputs)
  const data = Object.fromEntries(
    Object.entries(example).filter(([key]) => !inputNames.includes(key)),
  )
  const answer: Record<string, string> = {}
  for (const name of inputNames) {
    const value = example[name]
    // A selection, such as a multiple choice's, is ticked by its keys, as `answers` writes them.
    if (Array.isArray(value) && value.every((key) => typeof key === 'string'))
      answer[name] = value.join(', ')
    // A field of several parts, such as a point's coordinates, is typed as its values apart by `;`.
    else if (Array.isArray(value) && value.every((part) => typeof part === 'number'))
      answer[name] = value.join(' ; ')
    else if (typeof value === 'string') answer[name] = value
    else throw new Error(`Its answer ${name} is not typed: ${String(value)}`)
  }
  const Step = step as unknown as Component<Record<string, unknown>>
  const sequenceId = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const student = converse(() => (
    <StepContext value={() => ({ url: '/', sequenceId, sequencePosition: 0, position: 0 })}>
      <Step {...data} />
    </StepContext>
  ))
  // One input is one field, whatever its name, as a point's, named after the point.
  if (inputNames.length === 1) await student.answer(answer[inputNames[0]!]!)
  else await student.answer(answer)
  return student.cases()
}

const show = (example: object) =>
  Object.entries(example)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(', ')

/**
 * The tests of a step's feedback, made by `feedback`, each a title and what it runs:
 * its right answers (`accept`) must be accepted,
 * and the examples of each of its cases,
 * decided without rendering, then played as a student would, its case shown on the page:
 * an explanation's examples must come under it,
 * a mistake's must come from it rather than from another before it, and a guide's lead by it.
 * They ask the SymAPI at SYMAPI_URL, which must be running,
 * and the package's test setup must load `src/exercise/test.mocks` first, as for `conversation`,
 * and `test.setup.ts`, which gives them the time they take.
 *
 * @example
 * for (const [title, run] of listFeedbackTests(Factor)) test(title, run)
 */
export function listFeedbackTests<S extends StepSchema, B, A>(
  tested: TestedStep<S, B, A>,
): [string, () => Promise<void>][] {
  // Its types matter no more: the examples are read through its schema.
  const step = tested as unknown as AnyStep
  const spec = findSpec(step.config.feedback)
  if (!spec) throw new Error('Its feedback is not made by feedback({…})')
  const name = step.config.name ?? 'the step'
  const tests: [string, () => Promise<void>][] = []
  for (const example of spec.accept ?? [])
    tests.push([
      `${name} accepts ${show(example)}`,
      async () => {
        expect((await gradeExample(step, example as Record<string, unknown>)).correct).toBe(true)
      },
    ])
  const cases = [
    ['explain', spec.explain],
    ['mistake', spec.mistakes],
    ['guide', spec.guides],
  ] as const
  for (const [kind, list] of cases)
    for (const { name: caseName, examples } of list ?? [])
      for (const example of examples) {
        const title = `${name}: ${kind}:${caseName} after ${show(example)}`
        tests.push([
          title,
          async () => {
            const verdict = await classifyExample(step, example as Record<string, unknown>)
            expect(listCases(verdict).split(' ')).toContain(`${kind}:${caseName}`)
            const shown = await playExample(step, example as Record<string, unknown>, title)
            expect(shown).toContain(`${kind}:${caseName}`)
          },
        ])
      }
  return tests
}

/** The tests of the feedback of each step a module exports whose feedback `feedback({…})` made, as `listFeedbackTests` gives them. */
export function listModuleFeedbackTests(module: Record<string, unknown>) {
  return Object.values(module).flatMap((value) => {
    const step = value as Partial<AnyStep> | undefined
    return typeof value === 'function' && findSpec(step?.config?.feedback)
      ? listFeedbackTests(value as unknown as Parameters<typeof listFeedbackTests>[0])
      : []
  })
}
