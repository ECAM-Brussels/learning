import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { afterAll, afterEach, describe, expect, spyOn, test } from 'bun:test'
import { onSettled, Show, useContext } from 'solid-js'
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

const { createStep } = await import('./createStep')
const { Preview, PreviewContext } = await import('./preview')
const { answers, asks, asksHelp, ends, shows } = await import('./turns')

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
      <ctx.fields.answer />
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

/** Which of three numbers is even, ticked as a choice: the help of `Half`. */
const Even = createStep({
  schema: { data: {}, inputs: { selection: v.array(v.string()) } },
  prompt: (ctx) => (
    <div>
      <p data-testid="question">Lequel est pair ?</p>
      <ctx.fields.selection />
      {[
        ['a', 'Trois'],
        ['b', 'Quatre'],
        ['c', 'Cinq'],
      ].map(([key, text]) => (
        <label>
          <input type="radio" name="even" data-field="selection" data-choice={key} />
          {text}
        </label>
      ))}
    </div>
  ),
  grade: (ctx) => ctx.inputs.selection.join() === 'b',
  feedback: (ctx) => <p data-testid="feedback">{ctx.correct ? 'Pair' : 'Impair'}</p>,
})

/** Which number is four, stored as the number itself rather than the key of its choice. */
const Four = createStep({
  schema: { data: {}, inputs: { number: v.number() } },
  prompt: (ctx) => (
    <div>
      {(
        [
          ['three', 'Trois', 3],
          ['four', 'Quatre', 4],
        ] as const
      ).map(([key, text, number]) => (
        <label>
          <input
            type="radio"
            name="four"
            data-field="number"
            data-choice={key}
            onChange={() => ctx.draft.set('number', number)}
          />
          {text}
        </label>
      ))}
    </div>
  ),
  grade: (ctx) => ctx.inputs.number === 4,
  feedback: (ctx) => <p data-testid="feedback">{ctx.correct ? 'Quatre' : 'Pas quatre'}</p>,
})

/** Which number is four, whose labels show a moment after the step, as a formula may. */
const LateFour = createStep({
  schema: { data: {}, inputs: { number: v.number() } },
  prompt: (ctx) => {
    const labels: HTMLSpanElement[] = []
    onSettled(() => {
      const timer = setTimeout(() => {
        labels[0]!.textContent = 'Trois'
        labels[1]!.textContent = 'Quatre'
      }, 200)
      return () => clearTimeout(timer)
    })
    return (
      <div>
        {([3, 4] as const).map((number, i) => (
          <label>
            <input
              type="radio"
              name="late-four"
              data-field="number"
              data-choice={String(number)}
              onChange={() => ctx.draft.set('number', number)}
            />
            <span ref={(span) => (labels[i] = span)} />
          </label>
        ))}
      </div>
    )
  },
  grade: (ctx) => ctx.inputs.number === 4,
  feedback: (ctx) => <p data-testid="feedback">{ctx.correct ? 'Quatre' : 'Pas quatre'}</p>,
})

/** "Half of 4 = ?", whose help asks which number is even. */
const Half = createStep({
  schema: { data: {}, inputs: { answer: v.string() } },
  prompt: (ctx) => (
    <div>
      <p data-testid="question">La moitié de 4 ?</p>
      <ctx.fields.answer />
    </div>
  ),
  help: () => <Even />,
  grade: (ctx) => ctx.inputs.answer === '2',
  feedback: (ctx) => <p data-testid="feedback">{ctx.correct ? 'Bravo' : 'Faux'}</p>,
})

const feedbacks = () => screen.queryAllByTestId('feedback').map((f) => f.textContent)

afterEach(() => localStorage.clear())

describe('Preview', () => {
  test('gives each answer to the step it names, the exercise then its remediation, and grades it', async () => {
    render(() => (
      <Preview turns={[answers(Sum, '4'), answers(Sum, '5')]}>
        <Sum id="preview-remediation" a={2} b={3} />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Faux', 'Bravo']), { timeout: 3000 })
    expect(screen.getAllByTestId('question')).toHaveLength(2)
    expect(localStorage.length).toBe(0)
  })

  test('leaves the step after the last answer open, and keeps what the reader submits in memory', async () => {
    render(() => (
      <Preview turns={[answers(Sum, '4')]}>
        <Sum id="preview-open" a={2} b={3} />
      </Preview>
    ))
    await waitFor(() => expect(screen.getAllByRole('textbox')).toHaveLength(2))
    const input = screen.getAllByRole<HTMLInputElement>('textbox')[1]!
    input.value = '5'
    fireEvent.input(input)
    // Enabled once the answer, now complete, is validated.
    const button = await screen.findByRole<HTMLButtonElement>('button', { name: 'Soumettre' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    await waitFor(() => expect(feedbacks()).toEqual(['Faux', 'Bravo']), { timeout: 3000 })
    expect(localStorage.length).toBe(0)
  })

  test('reports an answer that the step refuses', async () => {
    const error = spyOn(console, 'error').mockImplementation(() => {})
    try {
      render(() => (
        <Preview turns={[answers(Sum, 'five')]}>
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
      <Preview turns={[answers(Sum, '4'), answers(Sum, '5')]}>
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

  test('passes the turns that check the page, so that a tested script shows as it is', async () => {
    render(() => (
      <Preview turns={[asks(Sum), answers(Sum, '4'), shows('Faux'), answers(Sum, '5'), ends()]}>
        <Sum id="preview-checks" a={2} b={3} />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Faux', 'Bravo']), { timeout: 3000 })
  })

  test('opens the help and ticks a choice by its text', async () => {
    render(() => (
      <Preview turns={[asksHelp(Half), answers(Even, 'Quatre')]}>
        <Half id="preview-help" />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Pair']), { timeout: 3000 })
  })

  test('answers the exercise after its help, which then closes', async () => {
    render(() => (
      <Preview turns={[asksHelp(Half), answers(Even, 'Quatre'), answers(Half, '2')]}>
        <Half id="preview-help-then-answer" />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Bravo']), { timeout: 3000 })
    expect(screen.queryByRole('button', { name: 'Aide' })).toBeNull()
  })

  test('ticks a choice by its key', async () => {
    render(() => (
      <Preview turns={[asksHelp(Half), answers(Even, 'c')]}>
        <Half id="preview-choice-key" />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Impair']), { timeout: 3000 })
  })

  test('ticks a choice that the step stores its own way, as a student would', async () => {
    render(() => (
      <Preview turns={[answers(Four, 'Quatre')]}>
        <Four id="preview-choice-stored" />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Quatre']), { timeout: 3000 })
  })

  test('waits for a choice whose text shows after the step, as a formula may', async () => {
    render(() => (
      <Preview turns={[answers(LateFour, 'Quatre')]}>
        <LateFour id="preview-late-choice" />
      </Preview>
    ))
    await waitFor(() => expect(feedbacks()).toEqual(['Quatre']), { timeout: 3000 })
  })

  test('stops at an answer that names no choice, rather than submit none', async () => {
    const error = spyOn(console, 'error').mockImplementation(() => {})
    try {
      render(() => (
        <Preview turns={[answers(Four, 'Cinq')]}>
          <Four id="preview-no-choice" />
        </Preview>
      ))
      await waitFor(
        () =>
          expect(error.mock.calls.map((call: unknown[]) => call[0])).toContain(
            'A preview answer names no choice',
          ),
        // It waits for the choice to show, as long as a formula may take.
        { timeout: 12_000 },
      )
      expect(feedbacks()).toEqual([])
    } finally {
      error.mockRestore()
    }
  }, 15_000)

  test('plays its turns before the reader scrolls to them, since it saves nothing', async () => {
    const observer = globalThis.IntersectionObserver
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    } as unknown as typeof IntersectionObserver
    try {
      render(() => (
        <Preview turns={[answers(Sum, '4'), answers(Sum, '5')]}>
          <Sum id="preview-unseen" a={2} b={3} />
        </Preview>
      ))
      await waitFor(() => expect(feedbacks()).toEqual(['Faux', 'Bravo']), { timeout: 3000 })
    } finally {
      globalThis.IntersectionObserver = observer
    }
  })

  test("stops at a turn that names a step the student isn't asked, leaving the exercise open", async () => {
    render(() => (
      <Preview turns={[answers(Even, 'b'), answers(Half, '2')]}>
        <Half id="preview-other-step" />
      </Preview>
    ))
    await screen.findByRole('button', { name: 'Aide' })
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(feedbacks()).toEqual([])
  })
})
