import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { flush, Loading, omit, snapshot } from 'solid-js'
import * as v from 'valibot'
import type { MaybeAsync } from './stepProps'
import type { StoredStep } from './storedStep'

const { getUser, hasPermissions } = await import('./test.mocks')

/**
 * Controllable IntersectionObserver: nothing is visible unless a test opts in.
 */
let visible = false
globalThis.IntersectionObserver = class {
  constructor(private callback: IntersectionObserverCallback) {}
  observe(target: Element) {
    if (visible)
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

const { Step } = await import('./step')
const { createStep } = await import('./createStep')
const { createDerivedStep } = await import('./createDerivedStep')
const { grade } = await import('./grade')
const { schemas } = await import('./schemas')
const { AnswerStorage, exerciseAnchor, StepContext } = await import('./context')
const { default: local } = await import('./context.local')
const { ExerciseOptions } = await import('./options')

const storageKey = (id: string, sequencePosition = 0) => `/:${id}:${sequencePosition}`
const stored = (id: string, sequencePosition = 0) =>
  JSON.parse(localStorage.getItem(storageKey(id, sequencePosition)) ?? 'null') as
    StoredStep[] | null

const schema = {
  data: { a: 'number', b: 'number' },
  inputs: { answer: 'string' },
} as const

type Sum = { a: number; b: number }
type SumProps = Partial<Omit<Parameters<typeof Step<typeof schema>>[0], 'data' | 'generate'>> & {
  data?: Sum
  generate?: () => MaybeAsync<Sum>
}

/**
 * A simple "a + b = ?" step. The prompt exposes its state through the DOM so tests can drive it.
 */
function SumStep(props: SumProps & { id?: string }) {
  return (
    <Step
      schema={schema}
      {...(props.generate ? { generate: props.generate } : { data: props.data ?? { a: 2, b: 3 } })}
      grade={({ data, inputs }) => Number(inputs.answer) === data.a + data.b}
      prompt={(p) => (
        <div>
          <p data-testid="question">
            {p.data.a} + {p.data.b} = ?
          </p>
          {p.fields.answer}
          <span data-testid="saved">{p.draft.saved?.answer ?? ''}</span>
          <span data-testid="current">{p.draft.current.answer ?? ''}</span>
          <span data-testid="correct">{String(p.draft.correct)}</span>
        </div>
      )}
      feedback={(p) => (
        <div data-testid="feedback">
          {p.correct ? 'Bravo' : 'Faux'} ({p.inputs.answer})
        </div>
      )}
      {...omit(props, 'data', 'generate')}
    />
  )
}

const answer = (value: string) => {
  const input = screen.getByRole<HTMLInputElement>('textbox')
  input.value = value
  fireEvent.input(input)
}
// The draft's last write shows once flushed, as the form's own submit does.
const submit = () => {
  flush()
  fireEvent.click(screen.getByRole('button', { name: 'Soumettre' }))
}

beforeEach(() => {
  visible = false
  hasPermissions.mockClear()
  hasPermissions.mockImplementation(async () => true)
})

describe('A step whose saved answer is slow to load', () => {
  test('leaves the page around it on screen, with a placeholder in its place', async () => {
    const answers = Promise.withResolvers<null>()
    const { fetchSequence } = local
    local.fetchSequence = Object.assign(async (...args: Parameters<typeof fetchSequence>) => {
      await answers.promise
      return fetchSequence(...args)
    }, fetchSequence)
    try {
      const { container } = render(() => (
        <Loading fallback="Chargement de la page">
          <h1>Additions</h1>
          <SumStep id="slow" />
        </Loading>
      ))
      expect(await screen.findByRole('heading', { name: 'Additions' })).toBeInTheDocument()
      expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
      // A link to the exercise already finds its place.
      expect(container.querySelector(`#${exerciseAnchor('slow')}`)).toBeInTheDocument()
      expect(screen.queryByTestId('question')).not.toBeInTheDocument()
      answers.resolve(null)
      expect(await screen.findByTestId('question')).toHaveTextContent('2 + 3 = ?')
      expect(container.querySelector('[aria-busy="true"]')).not.toBeInTheDocument()
    } finally {
      answers.resolve(null)
      local.fetchSequence = fetchSequence
    }
  })
})

describe('An answer that could not be saved, as when the connection drops', () => {
  test('stays in its field, with a message, until the student submits it again', async () => {
    localStorage.clear()
    const { saveStep } = local
    const { error } = console
    console.error = () => {}
    render(() => <SumStep id="not-saved" />)
    await screen.findByTestId('question')
    try {
      local.saveStep = async () => {
        throw new TypeError('Failed to fetch')
      }
      answer('5')
      submit()
      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Ta réponse n'a pas pu être enregistrée",
      )
      expect(screen.getByRole('textbox')).toHaveValue('5')
      expect(screen.queryByTestId('feedback')).not.toBeInTheDocument()
    } finally {
      local.saveStep = saveStep
      console.error = error
    }
    await waitFor(() => expect(screen.getByRole('button', { name: 'Soumettre' })).toBeEnabled())
    // Two answers within a second are one: the button may be clicked twice.
    await Bun.sleep(1000)
    submit()
    expect(await screen.findByTestId('feedback')).toHaveTextContent('Bravo (5)')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('schemas', () => {
  test('expr parses LaTeX strings into expressions', () => {
    const parsed = v.parse(schemas.expr, 'x^2')
    expect(parsed.json).toEqual(['Power', 'x', 2])
  })

  test('expr passes existing expressions through', () => {
    const parsed = v.parse(schemas.expr, 'x^2')
    expect(v.parse(schemas.expr, parsed).json).toEqual(parsed.json)
  })

  test('quantity parses a quantity field, LaTeX or a magnitude and a unit', async () => {
    const answer = v.parse(
      schemas.quantity,
      '\\placeholder[magnitude]{90}\\,\\placeholder[unit]{km/h}',
    )
    expect(await answer.isEqual(['25', 'm/s'])).toBe(true)
    expect(v.parse(schemas.quantity, '9.81\\,\\mathrm{m/s^2}').json).toEqual(
      v.parse(schemas.quantity, ['9.81', 'm/s^2']).json,
    )
  })

  test('quantity is saved as it was written, and parses again', () => {
    const latex = '\\placeholder[magnitude]{90}\\,\\placeholder[unit]{km/h}'
    const saved = JSON.parse(JSON.stringify({ attempt: v.parse(schemas.quantity, latex) })) as {
      attempt: string
    }
    expect(saved).toEqual({ attempt: latex })
    expect(v.parse(schemas.quantity, saved.attempt).unit).toEqual(['Divide', 'km', 'h'])
  })

  test('quantity rejects a field with an empty box, or no unit', () => {
    expect(
      v.safeParse(schemas.quantity, '\\placeholder[magnitude]{90}\\,\\placeholder[unit]{}').success,
    ).toBe(false)
    expect(v.safeParse(schemas.quantity, '90').success).toBe(false)
  })

  test('vector reads a list of components', () => {
    const point = v.parse(schemas.vector, ['1', '-2'])
    expect(point.dimension).toBe(2)
    expect(point.norm().N()).toBeCloseTo(Math.sqrt(5))
    expect(JSON.stringify(point)).toBe('["1","-2"]')
  })

  test('exact refuses a decimal, and takes an exact value', () => {
    expect(v.safeParse(schemas.exact, '3.61').issues?.[0]?.message).toBe(
      "Donne la valeur exacte, sans l'arrondir.",
    )
    expect(v.safeParse(schemas.exact, '\\sqrt{13}').success).toBe(true)
  })

  test('jsx accepts strings as-is', () => {
    expect(v.parse(schemas.jsx, 'hello')).toBe('hello')
  })

  test('jsx values that are not strings are dropped from JSON', () => {
    const el = document.createElement('span')
    const parsed = v.parse(schemas.jsx, el)
    expect(parsed).toBe(el)
    expect(JSON.stringify({ el: parsed })).toBe('{}')
  })

  test('primitive schemas validate their type', () => {
    expect(v.parse(schemas.number, 1)).toBe(1)
    expect(v.parse(schemas.boolean, true)).toBe(true)
    expect(v.parse(schemas.string, 's')).toBe('s')
    expect(() => v.parse(schemas.number, '1')).toThrow()
  })
})

describe('Step', () => {
  test('fields show saved answers as they were written', async () => {
    const quantity = '\\placeholder[magnitude]{30}\\,\\placeholder[unit]{\\mathrm{km}}'
    const QuantityStep = () => (
      <Step
        id="saved-fields"
        schema={{ data: {}, inputs: { attempt: 'quantity', expression: 'expr' } }}
        data={{}}
        prompt={(p) => (
          <>
            {p.fields.attempt}
            {p.fields.expression}
            <span data-testid="saved">{p.draft.saved ? 'saved' : ''}</span>
          </>
        )}
        grade={() => true}
      />
    )
    const { unmount } = render(() => <QuantityStep />)
    fireEvent.input(await screen.findByTestId('quantity-field'), { target: { value: quantity } })
    fireEvent.input(screen.getByTestId('math-field'), { target: { value: 'x^2' } })
    submit()
    await waitFor(() => expect(stored('saved-fields')?.[0]?.submitted).toBe(true))
    unmount()
    // Coming back to the page: the fields start from the saved answers.
    render(() => <QuantityStep />)
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('saved'))
    expect(screen.getByTestId('quantity-field')).toHaveValue(quantity)
    expect(screen.getByTestId('math-field')).toHaveValue('x^2')
  })

  test('gives prompt and feedback plain data, not store proxies, which a helper can read after an await', async () => {
    // A store proxy can't be read after an `await` while the step is refetched: on the dev server,
    // formulas of a remediation came out empty. Solid's snapshot returns a plain object itself.
    const plain: boolean[] = []
    render(() => (
      <Step
        id="plain-data"
        schema={{ data: { e: 'expr' }, inputs: { answer: 'expr' } }}
        data={{ e: 'x^2' }}
        prompt={(p) => {
          plain.push(snapshot(p.data.e) === p.data.e)
          return p.fields.answer
        }}
        grade={() => false}
        feedback={(ctx) => {
          plain.push(
            snapshot(ctx.data.e) === ctx.data.e,
            snapshot(ctx.inputs.answer) === ctx.inputs.answer,
          )
          return <p data-testid="feedback">done</p>
        }}
      />
    ))
    fireEvent.input(await screen.findByTestId('math-field'), { target: { value: 'x' } })
    submit()
    await screen.findByTestId('feedback')
    expect(plain).toEqual([true, true, true])
  })

  describe('async checks on an input', () => {
    const withoutSlash = v.pipeAsync(
      schemas.expr,
      v.checkAsync(
        async (e) => !JSON.stringify(e.toJSON()).includes('/'),
        'Écris-le sans fraction.',
      ),
    )
    const CheckedStep = (props: { checked: boolean }) => (
      <Step
        id="async-check"
        schema={{ data: {}, inputs: { attempt: props.checked ? withoutSlash : 'expr' } }}
        data={{}}
        prompt={(p) => (
          <>
            {p.fields.attempt}
            <span data-testid="saved">{p.draft.saved ? 'saved' : ''}</span>
          </>
        )}
        grade={() => false}
      />
    )

    test('show their message instead of the submit button until they hold, in a math field', async () => {
      render(() => <CheckedStep checked />)
      fireEvent.input(await screen.findByTestId('math-field'), { target: { value: '1/2' } })
      expect(await screen.findByText('Écris-le sans fraction.')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument()
      fireEvent.input(screen.getByTestId('math-field'), { target: { value: 'x + 1' } })
      await screen.findByRole('button', { name: 'Soumettre' })
      expect(screen.queryByText('Écris-le sans fraction.')).not.toBeInTheDocument()
      submit()
      await waitFor(() => expect(stored('async-check')?.[0]?.state).toEqual({ attempt: 'x + 1' }))
    })

    test('refuse the answer with a message, rather than failing the step, when they throw', async () => {
      const failing = v.pipeAsync(
        schemas.expr,
        v.checkAsync(async (e) => {
          if (e.unknowns().includes('y')) throw new Error('Internal Server Error')
          return true
        }, 'never shown'),
      )
      const error = console.error
      console.error = () => {}
      render(() => (
        <Step
          id="async-check-throws"
          schema={{ data: {}, inputs: { attempt: failing } }}
          data={{}}
          prompt={(p) => <>{p.fields.attempt}</>}
          grade={() => false}
        />
      ))
      fireEvent.input(await screen.findByTestId('math-field'), { target: { value: 'y' } })
      const message = await screen.findByText(/n'a pas pu être vérifiée/)
      console.error = error
      expect(message.textContent).toContain('complète-la ou réessaie')
      expect(screen.queryByRole('button', { name: 'Soumettre' }) === null).toBe(true)
      fireEvent.input(screen.getByTestId('math-field'), { target: { value: 'x' } })
      await screen.findByRole('button', { name: 'Soumettre' })
    })

    test('leave a saved answer readable, though it fails a check added since', async () => {
      localStorage.removeItem(storageKey('async-check'))
      const { unmount } = render(() => <CheckedStep checked={false} />)
      fireEvent.input(await screen.findByTestId('math-field'), { target: { value: '1/2' } })
      // Its checks are async: the answer can be submitted once they hold.
      await waitFor(() => expect(screen.getByRole('button', { name: 'Soumettre' })).toBeEnabled())
      submit()
      await waitFor(() => expect(stored('async-check')?.[0]?.submitted).toBe(true))
      unmount()
      render(() => <CheckedStep checked />)
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('saved'))
      expect(screen.getByTestId('math-field')).toHaveValue('1/2')
    })
  })

  test('renders the prompt with static data and an input per schema field', async () => {
    render(() => <SumStep id="render" />)
    expect(await screen.findByTestId('question')).toHaveTextContent('2 + 3 = ?')
    expect(screen.getByRole('textbox')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Soumettre' })).toBeInTheDocument()
    expect(screen.queryByTestId('feedback')).not.toBeInTheDocument()
  })

  test('accepts data from a (possibly async) generator', async () => {
    render(() => <SumStep id="generator" generate={async () => ({ a: 10, b: 20 })} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('10 + 20 = ?')
  })

  test('updates the draft state when an input changes', async () => {
    render(() => <SumStep id="draft" />)
    await screen.findByRole('textbox')
    answer('7')
    await waitFor(() => expect(screen.getByTestId('current')).toHaveTextContent('7'))
    expect(screen.getByTestId('saved')).toHaveTextContent('')
  })

  test('grades and saves a correct submission, then shows feedback and the next step', async () => {
    const grade = mock<NonNullable<SumProps['grade']>>(
      ({ data, inputs }) => Number(inputs.answer) === data.a + data.b,
    )
    render(() => (
      <SumStep id="correct" grade={grade}>
        <p>Next step</p>
      </SumStep>
    ))
    await screen.findByRole('textbox')
    answer('5')
    submit()

    expect(await screen.findByTestId('feedback')).toHaveTextContent('Bravo (5)')
    expect(screen.getByText('Next step')).toBeInTheDocument()
    expect(grade).toHaveBeenCalledTimes(1)
    expect(grade.mock.calls[0]![0]).toEqual({
      data: { a: 2, b: 3 },
      inputs: { answer: '5' },
      computed: {},
    })
    expect(stored('correct')).toEqual([
      { data: { a: 2, b: 3 }, state: { answer: '5' }, submitted: true, correct: true, version: 1 },
    ])
    // Once correct, the step can no longer be submitted
    expect(screen.queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
  })

  test('an incorrect submission shows negative feedback and hides the next step', async () => {
    render(() => (
      <SumStep id="incorrect">
        <p>Next step</p>
      </SumStep>
    ))
    await screen.findByRole('textbox')
    answer('4')
    submit()

    expect(await screen.findByTestId('feedback')).toHaveTextContent('Faux (4)')
    expect(screen.queryByText('Next step')).not.toBeInTheDocument()
    expect(stored('incorrect')?.[0]).toMatchObject({ submitted: true, correct: false })
    expect(screen.queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument()
  })

  test('remembers the earlier answers to the same question, with the note each was given', async () => {
    render(() => (
      <SumStep
        id="attempts"
        feedback={(p) => (
          <>
            <p data-testid="memory">
              {p.attempts.map((a) => `${a.inputs.answer}:${a.correct}:${a.note ?? ''}`).join(',')}
            </p>
            {!p.correct && <p.Self note={`after-${p.inputs.answer}`} />}
          </>
        )}
      />
    ))
    const field = (i: number) => screen.getAllByRole<HTMLInputElement>('textbox')[i]!
    const type = (i: number, value: string) => {
      field(i).value = value
      fireEvent.input(field(i))
      flush()
      fireEvent.click(screen.getByRole('button', { name: 'Soumettre' }))
    }
    await screen.findByRole('textbox')
    type(0, '4')
    await waitFor(() => expect(screen.getAllByRole('textbox')).toHaveLength(2))
    type(1, '6')
    await waitFor(() => expect(screen.getAllByRole('textbox')).toHaveLength(3))
    type(2, '5')
    await waitFor(() =>
      expect(screen.getAllByTestId('memory').map((m) => m.textContent)).toEqual([
        '',
        '4:false:after-4',
        '4:false:after-4,6:false:after-6',
      ]),
    )
  })

  test("puts the step's tools under it, before its feedback and the steps there", async () => {
    render(() => <SumStep id="tools-before-feedback" />)
    await screen.findByRole('textbox')
    answer('4')
    submit()

    const feedback = await screen.findByTestId('feedback')
    const reset = await screen.findByRole('button', { name: "Recommencer l'exercice" })
    const before = Boolean(
      reset.compareDocumentPosition(feedback) & Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(before).toBe(true)
  })

  test('requires every result to be true when grade returns an array', async () => {
    render(() => <SumStep id="array" grade={() => [true, Promise.resolve(false)]} />)
    await screen.findByRole('textbox')
    answer('5')
    submit()
    expect(await screen.findByTestId('feedback')).toHaveTextContent('Faux')
    expect(stored('array')?.[0]?.correct).toBe(false)
  })

  test('allowResubmissions keeps the submit button after an incorrect answer', async () => {
    render(() => <SumStep id="resubmit" options={{ allowResubmissions: true }} />)
    await screen.findByRole('textbox')
    answer('4')
    submit()
    await screen.findByTestId('feedback')
    expect(screen.getByRole('button', { name: 'Soumettre' })).toBeInTheDocument()
  })

  test('initialState prefills the draft from data', async () => {
    render(() => (
      <SumStep id="initial-state" initialState={(data) => ({ answer: String(data.a) })} />
    ))
    expect(await screen.findByTestId('current')).toHaveTextContent('2')
  })

  test('saved state takes precedence over initialState', async () => {
    localStorage.setItem(
      storageKey('initial-state-saved'),
      JSON.stringify([{ data: { a: 2, b: 3 }, state: { answer: '9' }, submitted: false }]),
    )
    render(() => <SumStep id="initial-state-saved" initialState={() => ({ answer: 'default' })} />)
    await waitFor(() => expect(screen.getByTestId('current')).toHaveTextContent('9'))
  })

  test('restores a saved submission from storage', async () => {
    localStorage.setItem(
      storageKey('restore'),
      JSON.stringify([
        { data: { a: 2, b: 3 }, state: { answer: '5' }, submitted: true, correct: true },
      ]),
    )
    render(() => <SumStep id="restore" />)
    expect(await screen.findByTestId('feedback')).toHaveTextContent('Bravo (5)')
    expect(screen.getByTestId('saved')).toHaveTextContent('5')
    expect(screen.getByTestId('correct')).toHaveTextContent('true')
    expect(screen.getByRole('textbox')).toHaveValue('5')
  })

  test('saved data overrides generated data, but not static data', async () => {
    const saved = [{ data: { a: 100, b: 200 }, state: {}, submitted: false }]
    localStorage.setItem(storageKey('gen-saved'), JSON.stringify(saved))
    localStorage.setItem(storageKey('static-saved'), JSON.stringify(saved))
    render(() => (
      <>
        <SumStep id="gen-saved" generate={() => ({ a: 1, b: 1 })} />
        <SumStep id="static-saved" />
      </>
    ))
    await waitFor(() => {
      const questions = screen.getAllByTestId('question').map((q) => q.textContent)
      expect(questions).toEqual(['100 + 200 = ?', '2 + 3 = ?'])
    })
  })

  test('saves an empty attempt once the step becomes visible', async () => {
    visible = true
    render(() => <SumStep id="visible" />)
    await waitFor(() =>
      expect(stored('visible')).toEqual([
        { data: { a: 2, b: 3 }, state: {}, submitted: false, version: 1 },
      ]),
    )
    expect(screen.queryByTestId('feedback')).not.toBeInTheDocument()
  })

  test('readOnly hides the submit button and makes inputs read-only', async () => {
    render(() => <SumStep id="readonly" options={{ readOnly: true }} />)
    await screen.findByRole('textbox')
    expect(screen.queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
  })

  test('readOnly accepts a date, active once it has passed', async () => {
    render(() => (
      <>
        <SumStep id="past" options={{ readOnly: new Date(0) }} />
        <SumStep id="future" options={{ readOnly: new Date(Date.now() + 3_600_000) }} />
      </>
    ))
    await waitFor(() => expect(screen.getAllByRole('textbox')).toHaveLength(2))
    expect(screen.getAllByRole('button', { name: 'Soumettre' })).toHaveLength(1)
  })

  test('options are inherited from ExerciseOptions', async () => {
    render(() => (
      <ExerciseOptions readOnly>
        <SumStep id="inherited" />
      </ExerciseOptions>
    ))
    await screen.findByRole('textbox')
    expect(screen.queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument()
  })

  test('options can be computed from the data', async () => {
    const options = mock((data: { a: number }) => ({ readOnly: data.a === 2 }))
    render(() => <SumStep id="options-fn" options={options} />)
    await screen.findByRole('textbox')
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument(),
    )
    expect(options).toHaveBeenCalledWith({ a: 2, b: 3 })
  })

  test('showFeedback: false hides feedback after submitting', async () => {
    render(() => <SumStep id="no-feedback" options={{ showFeedback: false }} />)
    await screen.findByRole('textbox')
    answer('5')
    submit()
    await waitFor(() => expect(stored('no-feedback')?.[0]?.submitted).toBe(true))
    expect(screen.queryByTestId('feedback')).not.toBeInTheDocument()
  })

  test('folds the video behind a button, and shows it only until the step is answered', async () => {
    render(() => <SumStep id="video" options={{ video: 'https://example.com/v' }} />)
    const open = await screen.findByRole('button', { name: 'Voir la vidéo explicative' })
    expect(screen.queryByTestId('video') === null).toBe(true)
    fireEvent.click(open)
    expect((await screen.findByTestId('video')).getAttribute('data-src')).toBe(
      'https://example.com/v?autoplay=1',
    )
    answer('5')
    submit()
    await screen.findByTestId('feedback')
    expect(screen.queryByTestId('video') === null).toBe(true)
  })

  test('children can be a function of data and inputs', async () => {
    render(() => (
      <SumStep id="children-fn">
        {(p) => (
          <p data-testid="next">
            {p.data.a + p.data.b} = {p.inputs.answer}
          </p>
        )}
      </SumStep>
    ))
    await screen.findByRole('textbox')
    answer('5')
    submit()
    expect(await screen.findByTestId('next')).toHaveTextContent('5 = 5')
  })

  test('calls onChange with the stored steps of its sequence position', async () => {
    const onChange = mock()
    render(() => <SumStep id="on-change" onChange={onChange} />)
    await screen.findByRole('textbox')
    answer('5')
    submit()
    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith({
        0: {
          data: { a: 2, b: 3 },
          state: { answer: '5' },
          submitted: true,
          correct: true,
          version: 1,
        },
      }),
    )
  })

  test('nested steps are stored at the next position', async () => {
    render(() => (
      <SumStep id="nested">
        <SumStep id="nested" data={{ a: 1, b: 1 }} />
      </SumStep>
    ))
    await screen.findByRole('textbox')
    answer('5')
    submit()
    await waitFor(() => expect(screen.getAllByTestId('question')).toHaveLength(2))
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox')
    inputs[1]!.value = '2'
    fireEvent.input(inputs[1]!)
    flush()
    fireEvent.click(screen.getByRole('button', { name: 'Soumettre' }))
    await waitFor(() => expect(stored('nested')).toHaveLength(2))
    expect(stored('nested')?.[1]).toMatchObject({
      data: { a: 1, b: 1 },
      state: { answer: '2' },
      correct: true,
    })
  })

  test('uses the sequence position from StepContext', async () => {
    // Within a `Loading`, as those who give a `StepContext` put around a step.
    render(() => (
      <StepContext
        value={() => ({ url: '/', sequenceId: 'seq', sequencePosition: 3, position: 0 })}
      >
        <Loading>
          <SumStep id="seq" />
        </Loading>
      </StepContext>
    ))
    await screen.findByRole('textbox')
    answer('5')
    submit()
    await waitFor(() => expect(stored('seq', 3)?.[0]?.correct).toBe(true))
  })

  describe('id', () => {
    const message = /An exercise needs an id/

    test('without an id, of its own or from a sequence, the step shows an error instead', async () => {
      render(() => <SumStep />)
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(screen.queryByTestId('question')).not.toBeInTheDocument()
    })

    test('an empty id counts as none', async () => {
      render(() => (
        <StepContext value={() => ({ url: '/', sequenceId: '', sequencePosition: 0, position: 0 })}>
          <Loading>
            <SumStep id="" />
          </Loading>
        </StepContext>
      ))
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
    })

    test('the error replaces only that step', async () => {
      render(() => (
        <>
          <SumStep />
          <SumStep id="beside-missing" />
        </>
      ))
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(await screen.findByTestId('question')).toHaveTextContent('2 + 3 = ?')
    })

    test("the sequence's id is enough", async () => {
      render(() => (
        <StepContext
          value={() => ({
            url: '/',
            sequenceId: 'from-sequence',
            sequencePosition: 0,
            position: 0,
          })}
        >
          <Loading>
            <SumStep />
          </Loading>
        </StepContext>
      ))
      await screen.findByRole('textbox')
      answer('5')
      submit()
      await waitFor(() => expect(stored('from-sequence')?.[0]?.correct).toBe(true))
    })
  })

  describe('reset', () => {
    const seed = (id: string) =>
      localStorage.setItem(
        storageKey(id),
        JSON.stringify([
          { data: { a: 2, b: 3 }, state: { answer: '4' }, submitted: true, correct: false },
        ]),
      )

    test('resets a submitted exercise', async () => {
      seed('reset')
      render(() => <SumStep id="reset" />)
      const button = await screen.findByRole('button', { name: "Recommencer l'exercice" })
      expect(hasPermissions).toHaveBeenCalledWith(['exercise:deleteOwn'])
      fireEvent.click(button)
      // The answer is emptied too: starting again is from scratch.
      await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue(''))
      expect(stored('reset')).toEqual([{ data: { a: 2, b: 3 }, state: {}, submitted: false }])
      expect(screen.queryByTestId('feedback')).not.toBeInTheDocument()
    })

    test('is unavailable without permission', async () => {
      seed('no-permission')
      hasPermissions.mockImplementation(async () => false)
      render(() => <SumStep id="no-permission" />)
      await screen.findByTestId('feedback')
      await waitFor(() => expect(hasPermissions).toHaveBeenCalled())
      expect(screen.queryByRole('button', { name: "Recommencer l'exercice" })).toBeNull()
    })

    test('is unavailable when allowResets is false', async () => {
      seed('no-resets')
      render(() => <SumStep id="no-resets" options={{ allowResets: false }} />)
      await screen.findByTestId('feedback')
      expect(screen.queryByRole('button', { name: "Recommencer l'exercice" })).toBeNull()
    })

    test('is unavailable before submitting', async () => {
      render(() => <SumStep id="unsubmitted" />)
      await screen.findByRole('textbox')
      expect(screen.queryByRole('button', { name: "Recommencer l'exercice" })).toBeNull()
    })
  })
})

describe('createStep', () => {
  const Sum = createStep({
    schema,
    grade: ({ data, inputs }) => Number(inputs.answer) === data.a + data.b,
    prompt: (p) => (
      <div>
        <p data-testid="question">
          {p.data.a} + {p.data.b} = ?
        </p>
        {p.fields.answer}
      </div>
    ),
    feedback: (p) => <div data-testid="feedback">{p.correct ? 'Bravo' : 'Faux'}</div>,
    options: { allowResubmissions: true },
  })

  test('exposes its config', () => {
    expect(Sum.config.schema).toBe(schema)
  })

  test('takes data as individual props', async () => {
    render(() => <Sum id="create-props" a={4} b={5} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('4 + 5 = ?')
  })

  test('takes data through the data prop', async () => {
    render(() => <Sum id="create-data" generate={() => ({ a: 6, b: 7 })} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('6 + 7 = ?')
  })

  test('merges step options with prop options, props taking precedence', async () => {
    render(() => <Sum id="create-options" a={1} b={1} options={{ showFeedback: false }} />)
    await screen.findByRole('textbox')
    answer('3')
    submit()
    await waitFor(() => expect(stored('create-options')?.[0]?.correct).toBe(false))
    // allowResubmissions from the step config is kept
    expect(await screen.findByRole('button', { name: 'Soumettre' })).toBeInTheDocument()
    // showFeedback from props applies
    expect(screen.queryByTestId('feedback')).not.toBeInTheDocument()
  })

  test('feedback can be overridden by props', async () => {
    render(() => (
      <Sum
        id="create-feedback"
        a={1}
        b={1}
        feedback={(p) => <div data-testid="feedback">custom {String(p.correct)}</div>}
      />
    ))
    await screen.findByRole('textbox')
    answer('2')
    submit()
    expect(await screen.findByTestId('feedback')).toHaveTextContent('custom true')
  })
})

describe('compute', () => {
  /** "a + b = ?", whose sum is computed once asked, and whether the answer gives it once answered. */
  const asked = mock(async ({ a, b }: { a: number; b: number }) => a + b)
  const ComputedSum = createStep({
    schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
    compute: (v) =>
      v.asked('sum', asked).answered('right', ({ answer, sum }) => Number(answer) === sum),
    prompt: (ctx) => (
      <>
        <p data-testid="question">
          {ctx.data.a} + {ctx.data.b} = ? ({ctx.computed.sum})
        </p>
        {ctx.fields.answer}
      </>
    ),
    grade: (ctx) => ctx.computed.right,
    feedback: (ctx) => (
      <p data-testid="feedback">
        La somme vaut {ctx.computed.sum}
        {ctx.computed.right ? ', bravo' : ''}.
      </p>
    ),
  })

  test('types what it computes for each moment: the prompt sees only what is computed before an answer', () => {
    expect(() => {
      createStep({
        schema: { data: { a: 'number' }, inputs: { answer: 'string' } },
        compute: (v) => v.answered('length', ({ answer }) => answer.length),
        // @ts-expect-error -- What is computed once answered isn't there before.
        prompt: (ctx) => <p>{ctx.computed.length}</p>,
        grade: (ctx) => ctx.computed.length > 0,
      })
    }).not.toThrow()
  })

  test('gives what it computes once asked to the prompt, and with what it computes once answered to the grade and the feedback', async () => {
    asked.mockClear()
    render(() => <ComputedSum id="computed" a={2} b={3} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('2 + 3 = ? (5)')
    answer('5')
    submit()
    expect(await screen.findByTestId('feedback')).toHaveTextContent('La somme vaut 5, bravo.')
    expect(stored('computed')?.[0]).toMatchObject({ correct: true })
    expect(asked).toHaveBeenCalled()
  })

  test('grades a saved answer with what it computes, as a regrade does', async () => {
    expect(await grade(ComputedSum, { a: 2, b: 3 }, { answer: '5' })).toBe(true)
    expect(await grade(ComputedSum, { a: 2, b: 3 }, { answer: '6' })).toBe(false)
  })
})

describe('createDerivedStep', () => {
  const Sum = createStep({
    schema,
    grade: ({ data, inputs }) => Number(inputs.answer) === data.a + data.b,
    prompt: (p) => (
      <div>
        <p data-testid="question">
          {p.data.a} + {p.data.b} = ?
        </p>
        {p.fields.answer}
      </div>
    ),
    feedback: (p) => (
      <div data-testid="feedback">
        {p.correct ? 'Bravo' : 'Faux'} {p.data.a}+{p.data.b}
      </div>
    ),
  })
  const Double = createDerivedStep(Sum, {
    schema: { n: 'number' },
    data: ({ n }) => ({ a: n, b: n }),
  })

  test('transforms its data into the base step data', async () => {
    render(() => <Double id="derived" n={4} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('4 + 4 = ?')
  })

  test('grades and gives feedback with the transformed data, but stores the raw data', async () => {
    render(() => <Double id="derived-grade" n={4} />)
    await screen.findByRole('textbox')
    answer('8')
    submit()
    expect(await screen.findByTestId('feedback')).toHaveTextContent('Bravo 4+4')
    expect(stored('derived-grade')?.[0]).toMatchObject({ data: { n: 4 }, correct: true })
  })

  test('waits for a field given as a promise, as what the CAS decides', async () => {
    const Next = createDerivedStep(Sum, {
      schema: { n: 'number' },
      data: ({ n }) => ({
        a: n,
        b: Promise.resolve(n + 1),
      }),
    })
    render(() => <Next id="derived-async" n={4} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('4 + 5 = ?')
    answer('9')
    submit()
    expect(await screen.findByTestId('feedback')).toHaveTextContent('Bravo 4+5')
    expect(await grade(Next, { n: 4 }, { answer: '9' })).toBe(true)
  })

  test('validates the transformed data against the base schema', async () => {
    const Broken = createDerivedStep(Sum, {
      schema: { n: 'number' },
      data: ({ n }) => ({ a: n, b: 'x' as never }),
    })
    const error = console.error
    console.error = () => {}
    try {
      render(() => <Broken id="derived-broken" n={1} />)
      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Cette partie n'a pas pu s'afficher",
      )
    } finally {
      console.error = error
    }
  })
})

describe('every input', () => {
  const Pair = createStep({
    schema: {
      data: {},
      inputs: { sum: 'string', product: 'string', note: v.optional(v.string()) },
    },
    prompt: (ctx) => (
      <>
        {ctx.fields.sum}
        {ctx.fields.product}
      </>
    ),
    grade: (ctx) => ctx.inputs.sum === '5' && ctx.inputs.product === '6' && !ctx.inputs.note,
  })
  const fill = (field: HTMLInputElement, value: string) => {
    field.value = value
    fireEvent.input(field)
  }

  test('must be filled before the answer can be submitted, unless it is optional', async () => {
    render(() => <Pair id="every-input" />)
    const [sum, product] = await screen.findAllByRole<HTMLInputElement>('textbox')
    const button = screen.getByRole('button', { name: 'Soumettre' })
    expect(button).toBeDisabled()
    fill(sum!, '5')
    flush()
    expect(button).toBeDisabled()
    fill(product!, '6')
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    await waitFor(() => expect(stored('every-input')?.[0]).toMatchObject({ correct: true }))
  })

  test('is graded only once all are given', async () => {
    expect(await grade(Pair, {}, { sum: '5' } as never)).toBeNull()
    expect(await grade(Pair, {}, { sum: '5', product: '6' })).toBe(true)
  })
})

describe('a value that cannot be read', () => {
  const Unreadable = createStep({
    schema: { data: {}, inputs: { e: 'expr', f: 'formula' } },
    prompt: (ctx) => (
      <>
        {ctx.fields.e}
        {ctx.fields.f}
      </>
    ),
    grade: () => true,
  })

  test('is pointed out alike in every field, once the student leaves it', async () => {
    render(() => <Unreadable id="unreadable" />)
    const math = await screen.findByTestId('math-field')
    const text = document.querySelector<HTMLInputElement>('input[name="f"]')!
    fireEvent.input(math, { target: { value: '\\frac{' } })
    fireEvent.input(text, { target: { value: 'Fe((' } })
    flush()
    expect(screen.queryByText('Cette expression est incomplète ou mal écrite.')).toBeNull()
    fireEvent.focusOut(math)
    fireEvent.focusOut(text)
    expect(
      await screen.findByText('Cette expression est incomplète ou mal écrite.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Cette formule chimique est mal écrite.')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-invalid]')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Soumettre' })).toBeNull()
  })

  test('is not one when the field is emptied: the answer just waits for it', async () => {
    render(() => <Unreadable id="emptied" />)
    const math = await screen.findByTestId('math-field')
    fireEvent.input(math, { target: { value: 'x' } })
    fireEvent.input(math, { target: { value: '' } })
    fireEvent.focusOut(math)
    flush()
    expect(screen.getByRole('button', { name: 'Soumettre' })).toBeDisabled()
    expect(document.querySelectorAll('[data-invalid], [data-check-message]')).toHaveLength(0)
  })
})

describe('a grade for each input', () => {
  const Pair = createStep({
    schema: { data: { a: 'number', b: 'number' }, inputs: { sum: 'string', product: 'string' } },
    prompt: (ctx) => (
      <>
        <ctx.Attempt field="sum">
          <span>sum</span>
          {ctx.fields.sum}
        </ctx.Attempt>
        <ctx.Attempt field="product">
          <span>product</span>
          {ctx.fields.product}
        </ctx.Attempt>
      </>
    ),
    grade: (ctx) => ({
      sum: Number(ctx.inputs.sum) === ctx.data.a + ctx.data.b,
      product: Number(ctx.inputs.product) === ctx.data.a * ctx.data.b,
    }),
  })

  test('marks each line with its own grade, and grades the step with all of them', async () => {
    render(() => <Pair id="marks" a={2} b={3} />)
    const [sum, product] = await screen.findAllByRole<HTMLInputElement>('textbox')
    sum!.value = '5'
    fireEvent.input(sum!)
    product!.value = '5'
    fireEvent.input(product!)
    submit()
    const line = (name: string) => screen.getByText(name).parentElement!
    await waitFor(() => expect(line('product').querySelector('[aria-label]')).not.toBeNull())
    expect(line('sum').querySelector('[aria-label]')?.getAttribute('aria-label')).toBe('Correct')
    expect(line('product').querySelector('[aria-label]')?.getAttribute('aria-label')).toBe(
      'Incorrect',
    )
    expect(stored('marks')?.[0]).toMatchObject({ correct: false })
    expect(await grade(Pair, { a: 2, b: 3 }, { sum: '5', product: '6' })).toBe(true)
  })

  test('a grade must judge every input, and a line can only name one of them', () => {
    expect(() => {
      const schema = {
        data: { a: 'number' },
        inputs: { sum: 'string', product: 'string' },
      } as const
      createStep({
        schema,
        // @ts-expect-error -- `product` would go ungraded.
        grade: (ctx) => ({ sum: ctx.inputs.sum === '' }),
        prompt: () => null,
      })
      createStep({
        schema,
        grade: () => true,
        // @ts-expect-error -- not an input of the step.
        prompt: (ctx) => <ctx.Attempt field="summ">{ctx.fields.sum}</ctx.Attempt>,
      })
    }).not.toThrow()
  })
})

describe('a step that changed what it saves', () => {
  // Its first version saved the answer as `answer`.
  const Renamed = createStep({
    name: 'tests/renamed',
    schema: { data: { a: 'number', b: 'number' }, inputs: { attempt: 'string' } },
    migrations: [
      ({ data, state: { answer, ...state } }) => ({ data, state: { ...state, attempt: answer } }),
    ],
    prompt: (ctx) => (
      <>
        <p data-testid="question">
          {ctx.data.a} + {ctx.data.b} = ?
        </p>
        {ctx.fields.attempt}
      </>
    ),
    grade: (ctx) => Number(ctx.inputs.attempt) === ctx.data.a + ctx.data.b,
    feedback: (ctx) => (
      <p data-testid="feedback">
        {ctx.correct ? 'Bravo' : 'Faux'} ({ctx.inputs.attempt})
      </p>
    ),
  })
  const seed = (id: string, row: object) =>
    localStorage.setItem(storageKey(id), JSON.stringify([row]))

  test('shows the student the answer an earlier version saved, read through its migrations', async () => {
    seed('migrated', {
      data: { a: 2, b: 3 },
      state: { answer: '5' },
      submitted: true,
      correct: true,
    })
    render(() => <Renamed id="migrated" a={2} b={3} />)
    expect(await screen.findByTestId('feedback')).toHaveTextContent('Bravo (5)')
  })

  test('saves its name and version with each answer, for the next version to read it', async () => {
    localStorage.removeItem(storageKey('versioned'))
    render(() => <Renamed id="versioned" a={2} b={3} />)
    await screen.findByRole('textbox')
    answer('5')
    submit()
    await waitFor(() => expect(stored('versioned')?.[0]?.submitted).toBe(true))
    expect(stored('versioned')?.[0]).toMatchObject({
      stepName: 'tests/renamed',
      version: 2,
      state: { attempt: '5' },
    })
  })

  test('asks its own question, rather than show the answer to another exercise a page had in its place', async () => {
    seed('replaced', {
      stepName: 'tests/other',
      data: { a: 2, b: 3 },
      state: { attempt: '9' },
      submitted: true,
      correct: false,
    })
    render(() => <Renamed id="replaced" a={2} b={3} />)
    expect(await screen.findByRole('textbox')).toHaveValue('')
    expect(screen.queryByTestId('feedback')).not.toBeInTheDocument()
  })

  test('regrades an answer an earlier version saved as the step now grades it', async () => {
    const { regradeSavedAnswer } = await import('./grade')
    const saved = { data: { a: 2, b: 3 }, state: { answer: '5' }, submitted: true }
    expect(await regradeSavedAnswer(Renamed, saved)).toEqual({ parses: true, correct: true })
  })
})

describe('a vector input', () => {
  const Opposite = createStep({
    schema: { data: { x: 'vector' }, inputs: { y: 'vector2' } },
    prompt: (ctx) => <>{ctx.fields.y}</>,
    grade: (ctx) => ctx.inputs.y.isEqual(ctx.data.x.scale(-1)),
  })
  const field = (a: string, b: string) =>
    `\\begin{pmatrix}\\placeholder[x1]{${a}}\\\\\\placeholder[x2]{${b}}\\end{pmatrix}`

  test('reads the components that its field gives, a box for each', async () => {
    expect(await grade(Opposite, { x: [1, -2] }, { y: field('-1', '2') })).toBe(true)
    expect(await grade(Opposite, { x: [1, -2] }, { y: field('1', '2') })).toBe(false)
  })

  test('refuses a vector with a box left empty, or of another dimension', async () => {
    expect(await grade(Opposite, { x: [1, -2] }, { y: field('-1', '') })).toBeNull()
    expect(await grade(Opposite, { x: [1, -2] }, { y: ['-1', '2', '0'] })).toBeNull()
  })

  test('takes its data written whole, as a teacher writes a vector in a page', async () => {
    expect(await grade(Opposite, { x: '(1, -2)' }, { y: field('-1', '2') })).toBe(true)
    const column = '\\begin{pmatrix}1\\\\-2\\end{pmatrix}'
    expect(await grade(Opposite, { x: column }, { y: field('-1', '2') })).toBe(true)
  })

  test('is a field of the right dimension in the prompt', async () => {
    render(() => <Opposite id="vector-input" x={[1, 2]} />)
    expect(await screen.findByTestId('vector-field')).toHaveAttribute('data-dimension', '2')
  })
})

describe('union data schemas', () => {
  const Shape = createStep({
    schema: {
      data: v.variant('kind', [
        v.object({ kind: v.literal('square'), side: v.number() }),
        v.object({ kind: v.literal('rect'), width: v.number(), height: v.number() }),
      ]),
      inputs: { answer: 'string' },
    },
    grade: ({ data, inputs }) =>
      Number(inputs.answer) ===
      (data.kind === 'square' ? data.side ** 2 : data.width * data.height),
    prompt: (p) => (
      <div>
        <p data-testid="question">
          {p.data.kind === 'square'
            ? `square ${p.data.side}`
            : `rect ${p.data.width}x${p.data.height}`}
        </p>
        {p.fields.answer}
      </div>
    ),
    feedback: (p) => <div data-testid="feedback">{p.correct ? 'Bravo' : 'Faux'}</div>,
  })

  test('accepts a valibot union/variant schema as data', async () => {
    render(() => <Shape id="union-square" kind="square" side={3} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('square 3')
    answer('9')
    submit()
    expect(await screen.findByTestId('feedback')).toHaveTextContent('Bravo')
    expect(stored('union-square')?.[0]).toMatchObject({ data: { kind: 'square', side: 3 } })
  })

  test('narrows on each union member', async () => {
    render(() => <Shape id="union-rect" data={{ kind: 'rect', width: 2, height: 5 }} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('rect 2x5')
  })

  test('an array of raw shapes is shorthand for a union of objects', async () => {
    const Either = createStep({
      schema: {
        data: [{ a: 'number', b: 'number' }, { label: 'string' }],
        inputs: { answer: 'string' },
      },
      grade: () => true,
      prompt: (p) => (
        <p data-testid="question">
          {'label' in p.data ? p.data.label : `${p.data.a} + ${p.data.b}`}
        </p>
      ),
    })
    render(() => (
      <>
        <Either id="union-raw-1" a={1} b={2} />
        <Either id="union-raw-2" label="hello" />
      </>
    ))
    const questions = await screen.findAllByTestId('question')
    expect(questions.map((q) => q.textContent)).toEqual(['1 + 2', 'hello'])
  })

  test('a derived step can take a union as its own data schema', async () => {
    const Area = createDerivedStep(Shape, {
      schema: [{ square: 'number' }, { w: 'number', h: 'number' }],
      data: (data) =>
        'square' in data
          ? { kind: 'square' as const, side: data.square }
          : { kind: 'rect' as const, width: data.w, height: data.h },
    })
    render(() => <Area id="union-derived" w={3} h={4} />)
    expect(await screen.findByTestId('question')).toHaveTextContent('rect 3x4')
  })
})

describe('permissions', () => {
  const Guess = createStep({
    schema: { data: {}, inputs: { answer: 'string' } },
    prompt: (ctx) => <p>{ctx.fields.answer}</p>,
    grade: (ctx) => ctx.inputs.answer === '1',
  })

  test('are asked only once they matter: resetting a step needs it submitted', async () => {
    const { converse } = await import('./conversation')
    hasPermissions.mockClear()
    const student = converse(() => <Guess id="permissions" />)
    await student.waitingCount()
    expect(hasPermissions).not.toHaveBeenCalled()
    await student.answer('2')
    expect(hasPermissions).toHaveBeenCalledWith(['exercise:deleteOwn'])
  })
})

describe('Within an AnswerStorage', () => {
  test("a signed-in student's answer is kept where it says, under its address, and the server is asked nothing", async () => {
    getUser.mockClear()
    getUser.mockImplementation(async () => ({ id: 'student' }))
    try {
      render(() => (
        <AnswerStorage value={{ context: local, url: '/playground/one' }}>
          <SumStep id="isolated" />
        </AnswerStorage>
      ))
      await screen.findByRole('textbox')
      answer('5')
      submit()

      expect(await screen.findByTestId('feedback')).toHaveTextContent('Bravo (5)')
      expect(JSON.parse(localStorage.getItem('/playground/one:isolated:0') ?? 'null')).toEqual([
        {
          data: { a: 2, b: 3 },
          state: { answer: '5' },
          submitted: true,
          correct: true,
          version: 1,
        },
      ])
      expect(getUser).not.toHaveBeenCalled()
      expect(hasPermissions).not.toHaveBeenCalled()
    } finally {
      getUser.mockImplementation(async () => null)
    }
  })

  test('two documents with the same exercise keep their answers apart', async () => {
    localStorage.setItem(
      '/playground/one:shared:0',
      JSON.stringify([
        { data: { a: 2, b: 3 }, state: { answer: '5' }, submitted: true, correct: true },
      ]),
    )
    render(() => (
      <AnswerStorage value={{ context: local, url: '/playground/two' }}>
        <SumStep id="shared" />
      </AnswerStorage>
    ))
    await screen.findByRole('textbox')
    expect(screen.queryByTestId('feedback')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Soumettre' })).toBeInTheDocument()
  })
})
