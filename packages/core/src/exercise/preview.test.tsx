import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { afterAll, afterEach, describe, expect, spyOn, test } from 'bun:test'
import { Show, useContext } from 'solid-js'
import * as v from 'valibot'
import type { PreviewStore } from './preview'

await import('./test.mocks')

// Test files share globals: the next ones get back the observer they expect.
const hadObserver = 'IntersectionObserver' in globalThis
const originalObserver = globalThis.IntersectionObserver
afterAll(() => {
  if (hadObserver) globalThis.IntersectionObserver = originalObserver
  else delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver
})
globalThis.IntersectionObserver = class {
  constructor(private callback: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.callback(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    )
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
} as unknown as typeof IntersectionObserver

const { createStep } = await import('./base')
const { Preview, PreviewContext } = await import('./preview')

/** "2 + 3 = ?", asked again after a wrong answer. */
const Sum = createStep({
  schema: {
    data: { a: 'number', b: 'number' },
    inputs: { answer: v.pipe(v.string(), v.regex(/^\d+$/, 'Un nombre')) },
  },
  prompt: (ctx) => (
    <div>
      <p data-testid="question">
        {ctx.data.a} + {ctx.data.b} = ?
      </p>
      {ctx.inputs.answer}
    </div>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a + ctx.data.b,
  feedback: (ctx) => (
    <>
      <p data-testid="feedback">{ctx.correct ? 'Bravo' : 'Faux'}</p>
      <Show when={!ctx.correct}>
        <ctx.Self />
      </Show>
    </>
  ),
})

const feedbacks = () => screen.queryAllByTestId('feedback').map((f) => f.textContent)

afterEach(() => localStorage.clear())

describe('Preview', () => {
  test('submits each answer to the step at its position, and grades it', async () => {
    render(() => (
      <Preview answers={[{ answer: '4' }, { answer: '5' }]}>
        <Sum id="preview-remediation" a={2} b={3} />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Faux', 'Bravo']), { timeout: 3000 })
    expect(screen.getAllByTestId('question')).toHaveLength(2)
    expect(localStorage.length).toBe(0)
  })

  test('leaves the step after the last answer open, and keeps what the reader submits in memory', async () => {
    render(() => (
      <Preview answers={[{ answer: '4' }]}>
        <Sum id="preview-open" a={2} b={3} />
      </Preview>
    ))
    await waitFor(() => expect(screen.getAllByRole('textbox')).toHaveLength(2))
    const input = screen.getAllByRole<HTMLInputElement>('textbox')[1]!
    input.value = '5'
    fireEvent.input(input)
    fireEvent.click(await screen.findByRole('button', { name: 'Soumettre' }))
    await waitFor(() => expect(feedbacks()).toEqual(['Faux', 'Bravo']), { timeout: 3000 })
    expect(localStorage.length).toBe(0)
  })

  test('reports an answer that the step refuses', async () => {
    const error = spyOn(console, 'error').mockImplementation(() => {})
    try {
      render(() => (
        <Preview answers={[{ answer: 'five' }]}>
          <Sum id="preview-refused" a={2} b={3} />
        </Preview>
      ))
      await waitFor(() =>
        expect(error.mock.calls.map((call: unknown[]) => call[0])).toContain(
          'A preview answer is refused',
        ),
      )
      expect(feedbacks()).toEqual([])
    } finally {
      error.mockRestore()
    }
  })

  test('counts the progress of its answers, and starts again on a reset', async () => {
    let store: PreviewStore | null = null
    const Probe = () => {
      store = useContext(PreviewContext)
      return null
    }
    render(() => (
      <Preview answers={[{ answer: '4' }, { answer: '5' }]}>
        <Probe />
        <Sum id="preview-reset" a={2} b={3} />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Faux', 'Bravo']), { timeout: 3000 })
    const sequence = { url: '/', sequenceId: 'preview-reset' }
    expect(await store!.context.getProgress(sequence)).toEqual({ 0: false })
    fireEvent.click(screen.getByRole('button', { name: "Recommencer l'exercice" }))
    await waitFor(() => expect(feedbacks()).toEqual([]))
    expect(await store!.context.getProgress(sequence)).toEqual({ 0: null })
    expect(screen.getAllByTestId('question')).toHaveLength(1)
  })
})
