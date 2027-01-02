/** What a student sees of the inputs that `choice` and `bind` make, and what is saved once they answer. */
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { flush } from 'solid-js'

await import('./test.mocks')

if (!('IntersectionObserver' in globalThis))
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

const { Attempt } = await import('@learning/components')
const { createStep } = await import('./createStep')
const { choice, data } = await import('./fields')

const stored = (id: string) =>
  (
    JSON.parse(localStorage.getItem(`/:${id}:0`) ?? 'null') as
      { state: unknown; correct: boolean }[] | null
  )?.[0]
const submit = () => {
  flush()
  fireEvent.click(screen.getByRole('button', { name: 'Soumettre' }))
}

const Technique = createStep({
  schema: {
    data: data({ expected: 'string' }),
    inputs: {
      technique: choice({ table: 'La table', 'cyclic-parts': 'Des parties qui reviennent' }),
    },
  },
  prompt: (ctx) => <Attempt>{ctx.fields.technique}</Attempt>,
  grade: (ctx) => ctx.inputs.technique === ctx.data.expected,
})

/** A question whose wrong answer asks another one with choices. */
const Asking = createStep({
  schema: {
    data: data({ expected: 'string' }),
    inputs: { sure: choice({ yes: 'Oui', no: 'Non' }) },
  },
  prompt: (ctx) => <Attempt>{ctx.fields.sure}</Attempt>,
  grade: (ctx) => ctx.inputs.sure === 'yes',
  feedback: (ctx) => <Technique expected={ctx.data.expected} />,
})

/** A field of the prompt's own, which counts its clicks. */
function Counter(props: { value?: number; onChange: (value: number) => void; readOnly: boolean }) {
  return (
    <button
      type="button"
      disabled={props.readOnly}
      onClick={() => props.onChange((props.value ?? 0) + 1)}
    >
      {props.value ?? 0} clics
    </button>
  )
}

const Clicks = createStep({
  schema: { data: { n: 'number' }, inputs: { count: 'number' } },
  prompt: (ctx) => <Counter {...ctx.bind('count')} />,
  grade: (ctx) => ctx.inputs.count === ctx.data.n,
})

describe('choice', () => {
  test('the student picks an option among those listed, whose key is saved', async () => {
    render(() => <Technique id="technique" expected="cyclic-parts" />)
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(2))
    fireEvent.click(screen.getByLabelText('Des parties qui reviennent'))
    submit()
    await waitFor(() => expect(stored('technique')).toMatchObject({ correct: true }))
    expect(stored('technique')?.state).toEqual({ technique: 'cyclic-parts' })
  })

  test('a question asked after a wrong answer shows its own mark only, once answered', async () => {
    render(() => <Asking id="asking" expected="table" />)
    fireEvent.click(await screen.findByLabelText('Non'))
    submit()
    const option = await screen.findByLabelText('La table')
    const asked = option.closest('form')!
    const marks = () => asked.querySelectorAll('[aria-label="Correct"], [aria-label="Incorrect"]')
    await waitFor(() => expect(screen.getAllByLabelText('Incorrect')).not.toHaveLength(0))
    expect(marks().length).toBe(0)
    fireEvent.click(option)
    submit()
    await waitFor(() => expect(asked.querySelectorAll('[aria-label="Correct"]').length).toBe(1))
    expect(marks().length).toBe(1)
  })
})

describe('bind', () => {
  test("a field of the prompt's own changes the answer, which is saved", async () => {
    render(() => <Clicks id="clicks" n={2} />)
    const button = await screen.findByRole('button', { name: '0 clics' })
    fireEvent.click(button)
    fireEvent.click(await screen.findByRole('button', { name: '1 clics' }))
    await screen.findByRole('button', { name: '2 clics' })
    submit()
    await waitFor(() => expect(stored('clicks')).toMatchObject({ correct: true }))
    expect(stored('clicks')?.state).toEqual({ count: 2 })
    await waitFor(() => expect(screen.getByRole('button', { name: '2 clics' })).toBeDisabled())
  })
})
