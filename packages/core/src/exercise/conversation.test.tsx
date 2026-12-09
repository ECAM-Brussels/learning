import { describe } from 'bun:test'
import { Show } from 'solid-js'

const { testConversation, answers, shows, asks, ends } = await import('./script')
const { createStep } = await import('./base')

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

describe('testConversation', () => {
  testConversation('tells which step asks, and what the page says', Double, { n: 3 }, [
    asks(Double),
    shows('Le double de 3'),
    answers('5'),
    asks(Half),
    shows('La moitié de 6'),
    answers('3'),
    asks(Double),
    answers('6'),
    ends(),
  ])

  testConversation('compares text without its spaces, as formulas vary in them', Double, { n: 3 }, [
    shows('Le    double de 3'),
  ])

  testConversation(
    'answers a step that allows resubmissions again after a wrong answer',
    Half,
    { n: 8, options: { allowResubmissions: true } },
    [answers('3'), asks(Half), answers('4'), ends()],
  )
})
