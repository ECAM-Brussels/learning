import { expect } from 'bun:test'
import type { Component } from 'solid-js'
import * as v from 'valibot'
import { NewAnswerSchema, safeParseAnswer } from './answer'
import { StepContext } from './context'
import { converse } from './conversation'
import { classify, findSpec, listBranches, listCases, noteAfter } from './feedback'
import { computeAnswered, settleVerdicts } from './grade'
import { ShapeSchema } from './shape'
import { findFieldKind } from './step/draft'
import type { FeedbackProps, StepConfig, StepSchema, TypesOf } from './stepProps'
import { typedVector } from './turns'

/** What the tests read of a step, whatever its schema and values. */
type TestedStep<S extends StepSchema, B, A> = {
  config: Pick<
    StepConfig<S, B, A>,
    | 'schema'
    | 'grade'
    | 'compute'
    | 'feedback'
    | 'help'
    | 'name'
    | 'examples'
    | 'findMistake'
    | 'wrongAnswers'
  >
}
type AnyStep = TestedStep<StepSchema, object, object>

/** An example's data and answer read as the page reads them, then graded, with the scope its feedback reads. */
async function gradeExample(step: AnyStep, example: Record<string, unknown>) {
  const { schema } = step.config
  const inputNames = Object.keys(schema.inputs)
  const data = v.parse(
    ShapeSchema(schema.data),
    Object.fromEntries(
      Object.entries(example).filter(([key]) => !inputNames.includes(key) && key !== 'previous'),
    ),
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
  return {
    correct,
    data,
    answer: state.output as Record<string, unknown>,
    scope: { ...(data as object), ...inputs, ...computed },
  }
}

/**
 * Which cases of its step's feedback an example comes under:
 * its data and answer read as the page reads them, then graded, which it must fail, as the feedback's cases follow a wrong answer.
 */
async function classifyExample(step: AnyStep, example: Record<string, unknown>) {
  const { correct, data, scope } = await gradeExample(step, example)
  if (correct) throw new Error('It is a right answer, which the feedback does not remediate')
  const spec = findSpec(step.config.feedback)!
  return classify(
    spec,
    scope,
    (inputs) => computeAnswered<TypesOf<StepSchema>, object, object>(step.config, data, inputs),
    previousNote(step, example),
  )
}

/** The note of the answer before an example's, when it says which branch that answer took (`previous`). */
const previousNote = (step: AnyStep, example: Record<string, unknown>) =>
  typeof example.previous === 'string'
    ? noteAfter(findSpec(step.config.feedback)!, example.previous)
    : undefined

/**
 * An example played as a student would: the step asked with its data, answered as typed,
 * then the cases the page shows, as its feedback names them (`data-cases`).
 */
async function playExample(step: AnyStep, example: Record<string, unknown>, title: string) {
  localStorage.clear()
  const inputNames = Object.keys(step.config.schema.inputs)
  const data = Object.fromEntries(
    Object.entries(example).filter(([key]) => !inputNames.includes(key) && key !== 'previous'),
  )
  const answer: Record<string, string> = {}
  for (const name of inputNames) {
    const value = example[name]
    // An optional answer, left empty: its schema has already refused one that isn't.
    if (value === undefined) continue
    // A selection, such as a multiple choice's, is ticked by its keys, as `answers` writes them.
    if (Array.isArray(value) && value.every((key) => typeof key === 'string'))
      answer[name] = value.join(', ')
    // A vector's field has a box for each component.
    else if (
      Array.isArray(value) &&
      findFieldKind(step.config.schema.inputs[name]!).startsWith('vector')
    )
      answer[name] = typedVector(...(value as (string | number)[]))
    // A field of several parts, such as a point's coordinates, is typed as its values apart by `;`.
    else if (Array.isArray(value) && value.every((part) => typeof part === 'number'))
      answer[name] = value.join(' ; ')
    else if (typeof value === 'string') answer[name] = value
    else throw new Error(`Its answer ${name} is not typed: ${JSON.stringify(value)}`)
  }
  const Step = step as unknown as Component<Record<string, unknown>>
  const sequenceId = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  // The answer before, which only `Self` gives a step: its own feedback, given it as an earlier attempt.
  const note = previousNote(step, example)
  const Feedback = step.config.feedback as Component<FeedbackProps<object, object>>
  const feedback =
    note === undefined
      ? undefined
      : (ctx: FeedbackProps<object, object>) => (
          <Feedback {...ctx} attempts={[...ctx.attempts, { inputs: {}, correct: false, note }]} />
        )
  const student = converse(() => (
    <StepContext value={() => ({ url: '/', sequenceId, sequencePosition: 0, position: 0 })}>
      <Step {...data} feedback={feedback} />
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
 * and the examples of each of its named branches, which must take it,
 * decided without rendering, then played as a student would, the branch shown on the page;
 * those of the feedback itself must be wrong answers, which it remediates.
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
  for (const example of spec.examples ?? []) {
    const title = `${name}: feedback after ${show(example)}`
    tests.push([
      title,
      async () => {
        await classifyExample(step, example as Record<string, unknown>)
        await playExample(step, example as Record<string, unknown>, title)
      },
    ])
  }
  for (const branch of listBranches(spec))
    for (const example of branch.examples ?? []) {
      if (!branch.name) throw new Error('A branch with examples is named, which they test')
      const title = `${name}: ${branch.name} after ${show(example)}`
      tests.push([
        title,
        async () => {
          const verdict = await classifyExample(step, example as Record<string, unknown>)
          expect(listCases(verdict).split(' ')).toContain(branch.name!)
          const shown = await playExample(step, example as Record<string, unknown>, title)
          expect(shown).toContain(branch.name!)
        },
      ])
    }
  return tests
}

/**
 * The tests of a step's help: « Aide » shows it, for each data of its feedback's examples,
 * or without data for a step whose feedback has none.
 */
function listHelpTests(step: AnyStep): [string, () => Promise<void>][] {
  if (!step.config.help) return []
  const name = step.config.name ?? 'the step'
  const inputNames = Object.keys(step.config.schema.inputs)
  const spec = findSpec(step.config.feedback)
  const examples = spec
    ? [
        ...(spec.accept ?? []),
        ...(spec.examples ?? []),
        ...listBranches(spec).flatMap((branch) => branch.examples ?? []),
      ]
    : []
  const given = new Map(
    (examples.length > 0 ? examples : [{}]).map((example) => {
      const data = Object.fromEntries(
        Object.entries(example).filter(([key]) => !inputNames.includes(key) && key !== 'previous'),
      )
      return [show(data), data]
    }),
  )
  return [...given].map(([shown, data]) => {
    const title = `${name}: its help${shown && ` for ${shown}`}`
    return [
      title,
      async () => {
        localStorage.clear()
        const Step = step as unknown as Component<Record<string, unknown>>
        const sequenceId = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
        const student = converse(() => (
          <StepContext value={() => ({ url: '/', sequenceId, sequencePosition: 0, position: 0 })}>
            <Step {...data} />
          </StepContext>
        ))
        await student.askHelp()
        await student.help()
      },
    ]
  })
}

/**
 * The tests of a step's `examples`, each a title and what it runs: its right answers are accepted, its wrong ones refused,
 * those of a mistake named as it says, and so is each wrong answer the step knows from the examples' data (`wrongAnswers`),
 * such as the wrong values a Python check names, unless it gives the right one with these data.
 */
function listExampleTests(step: AnyStep): [string, () => Promise<void>][] {
  const { examples, findMistake, wrongAnswers, name = 'the step' } = step.config
  if (!examples) return []
  const { accept = [], refuse = [], mistakes = [] } = examples
  const inputNames = Object.keys(step.config.schema.inputs)
  const given = new Map(
    [...accept, ...refuse, ...mistakes.map(({ example }) => example)].map((example) => {
      const data = Object.entries(example).filter(([key]) => !inputNames.includes(key))
      return [show(Object.fromEntries(data)), example]
    }),
  )
  return [
    ...accept.map((example): [string, () => Promise<void>] => [
      `${name} accepts ${show(example)}`,
      async () => expect((await gradeExample(step, example)).correct).toBe(true),
    ]),
    ...refuse.map((example): [string, () => Promise<void>] => [
      `${name} refuses ${show(example)}`,
      async () => expect((await gradeExample(step, example)).correct).toBe(false),
    ]),
    ...mistakes.map(({ example, names }): [string, () => Promise<void>] => [
      `${name} names the mistake of ${show(example)}`,
      async () => {
        const { correct, data, answer } = await gradeExample(step, example)
        expect(correct).toBe(false)
        expect(names(data)).toContain((await findMistake?.(data, answer)) ?? 'no mistake')
      },
    ]),
    ...(wrongAnswers
      ? [...given].map(([shown, example]): [string, () => Promise<void>] => [
          `${name} names the wrong answers it knows${shown && ` for ${shown}`}`,
          async () => {
            const { data } = await gradeExample(step, example)
            const unnamed: string[] = []
            for (const { mistake, answer, named } of await wrongAnswers(data)) {
              if ((await gradeExample(step, { ...example, ...(answer as object) })).correct)
                continue
              const found = await named()
              if (found !== mistake)
                unnamed.push(`« ${mistake} » is named « ${found ?? 'nothing'} »`)
            }
            expect(unnamed).toEqual([])
          },
        ])
      : []),
  ]
}

/**
 * The tests of each step a module exports: of its feedback, when `feedback({…})` made it, as `listFeedbackTests` gives them,
 * of its `examples`, and of its help.
 */
export function listModuleFeedbackTests(module: Record<string, unknown>) {
  return Object.values(module).flatMap((value) => {
    const step = value as Partial<AnyStep> | undefined
    if (typeof value !== 'function' || !step?.config) return []
    return [
      ...(findSpec(step.config.feedback)
        ? listFeedbackTests(value as unknown as Parameters<typeof listFeedbackTests>[0])
        : []),
      ...listExampleTests(value as unknown as AnyStep),
      ...listHelpTests(value as unknown as AnyStep),
    ]
  })
}
