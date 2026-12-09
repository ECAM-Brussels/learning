import { describe, expect, test } from 'bun:test'
import { Show } from 'solid-js'

await import('./test.mocks')
const { testConversation, answers, shows, asks, ends } = await import('./script')
const { createStep } = await import('./base')
const { converse } = await import('./conversation')

const Half = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      La moitié de {ctx.data.n}
      {'\u202f'}? {ctx.inputs.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) * 2 === ctx.data.n,
})

const Double = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      Le double de {ctx.data.n}
      {'\u202f'}? {ctx.inputs.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.n * 2,
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Half n={ctx.data.n * 2}>
        <ctx.Self />
      </Half>
    </Show>
  ),
})

const Pair = createStep({
  schema: { data: {}, inputs: { a: 'string', b: 'string' } },
  prompt: (ctx) => (
    <p>
      {ctx.inputs.a} et {ctx.inputs.b}
    </p>
  ),
  grade: (ctx) => ctx.inputs.a === '1' && ctx.inputs.b === '2',
})

describe('testConversation', () => {
  testConversation('tells which step asks, and what the page says', () => <Double n={3} />, [
    asks(Double, 'Le double de 3'),
    answers(Double, '5'),
    shows('La moitié de 6'),
    answers(Half, '3'),
    answers(Double, { answer: '6' }),
    ends(),
  ])

  testConversation(
    'compares text without its spaces, as formulas vary in them',
    () => <Double n={3} />,
    [asks(Double, 'Le    double de 3')],
  )

  testConversation('shows only what appeared since the last answer', () => <Double n={3} />, [
    answers(Double, '5'),
    shows('La moitié de 6'),
    answers(Half, '3'),
    shows('Le double de 3'),
  ])

  testConversation('names fields by their input', () => <Pair />, [
    answers(Pair, { b: '2', a: '1' }),
    ends(),
  ])

  testConversation(
    'answers a step that allows resubmissions again after a wrong answer',
    () => <Half n={8} options={{ allowResubmissions: true }} />,
    [answers(Half, '3'), answers(Half, '4'), ends()],
  )

  test('text shown before the last answer no longer counts', async () => {
    localStorage.clear()
    const student = converse(() => <Double id="before" n={3} />, { timeout: 300 })
    await student.answer('5')
    expect(student.sees('Le double de 3')).rejects.toThrow('since the last answer')
  })

  test('names fields only as the exercise does', () => {
    // @ts-expect-error -- Pair has no field c.
    answers(Pair, { a: '1', c: '2' })
    // @ts-expect-error -- Pair's b is missing.
    answers(Pair, { a: '1' })
    // @ts-expect-error -- Pair has two fields: they must be named.
    answers(Pair, '1')
  })
})
