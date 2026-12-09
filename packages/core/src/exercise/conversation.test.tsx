import { beforeEach, describe, expect, test } from 'bun:test'
import { Show } from 'solid-js'

await import('./test.mocks')
const { createStep } = await import('./base')
const { converse } = await import('./conversation')

Object.assign(globalThis, {
  IntersectionObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  },
})

const Half = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      La moitié de {ctx.data.n}
      {' '}? {ctx.inputs.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) * 2 === ctx.data.n,
})

const Double = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      Le double de {ctx.data.n}
      {' '}? {ctx.inputs.answer}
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

beforeEach(() => localStorage.clear())

describe('converse', () => {
  test('tells which step waits for an answer, and what the page says', async () => {
    const student = converse(() => <Double id="double" n={3} />)
    expect(await student.waiting()).toBe(Double)
    expect(await student.prompt()).toContain('Le double de 3')
    await student.answer('5')
    expect(await student.waiting()).toBe(Half)
    await student.sees('La moitié de 6')
    await student.answer('3')
    expect(await student.waiting()).toBe(Double)
    await student.answer('6')
    expect(await student.waitingCount()).toBe(0)
  })

  test('compares text without its spaces, as formulas vary in them', async () => {
    const student = converse(() => <Double id="spaces" n={3} />)
    await student.sees('Le    double de 3')
  })

  test('answers a step that allows resubmissions again after a wrong answer', async () => {
    const student = converse(() => <Half id="again" n={8} options={{ allowResubmissions: true }} />)
    await student.answer('3')
    expect(await student.waiting()).toBe(Half)
    await student.answer('4')
    expect(await student.waitingCount()).toBe(0)
  })
})
