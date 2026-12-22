import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { createSignal, flush } from 'solid-js'

await import('../core/src/exercise/test.mocks')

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

const { Choices, MultipleChoice } = await import('./MultipleChoice')

const stored = (id: string) =>
  (JSON.parse(localStorage.getItem(`/:${id}:0`) ?? 'null') as { state: unknown }[] | null)?.[0]
const choose = (label: string) => fireEvent.click(screen.getByLabelText(label))
// The draft's last write shows once flushed, as the form's own submit does.
const submit = () => {
  flush()
  fireEvent.click(screen.getByRole('button', { name: 'Soumettre' }))
}
const labels = () => screen.getAllByRole('radio').map((el) => el.parentElement?.textContent)

const choices = { a: 'Alpha', b: 'Beta', c: 'Gamma', d: 'Delta' }

describe('MultipleChoice with an answer', () => {
  test('a single answer renders radio buttons and grades the selection', async () => {
    render(() => <MultipleChoice id="single" prompt={<p>?</p>} choices={choices} answer="b" />)
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(4))
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    choose('Alpha')
    choose('Beta')
    submit()
    await waitFor(() => expect(stored('single')).toMatchObject({ correct: true }))
    expect(stored('single')?.state).toEqual({ selection: ['b'] })
  })

  test('several answers render checkboxes and require all of them', async () => {
    render(() => (
      <MultipleChoice id="several" prompt={<p>?</p>} choices={choices} answer={['a', 'c']} />
    ))
    await waitFor(() => expect(screen.getAllByRole('checkbox')).toHaveLength(4))
    choose('Alpha')
    submit()
    await waitFor(() => expect(stored('several')).toMatchObject({ correct: false }))
  })
})

describe('MultipleChoice with its answer kept on the server', () => {
  test('grades as written in the tests, which run without the build', async () => {
    const { server$ } = await import('@learning/core')
    render(() => (
      <MultipleChoice id="hidden" prompt={<p>?</p>} choices={choices} answer={server$('b')} />
    ))
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(4))
    choose('Beta')
    submit()
    await waitFor(() => expect(stored('hidden')).toMatchObject({ correct: true }))
  })

  test("shows the browser's choices, whose keys tell nothing, as radio buttons for one key", async () => {
    const { server$ } = await import('@learning/core')
    // What the build gives the browser: the answer's form, without the answer.
    render(() => (
      <MultipleChoice
        id="redacted"
        prompt={<p>?</p>}
        choices={{ c1: 'Alpha', c2: 'Beta' }}
        answer={server$.redacted('')}
      />
    ))
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(2))
  })

  test('shows a prompt and choices written in Markdown, with maths between dollars', async () => {
    render(() => (
      <MultipleChoice
        id="markdown"
        prompt="La dérivée de $x^2$ ?"
        choices={{ a: '$2x$', b: '*rien*' }}
        answer="a"
      />
    ))
    // The tests show maths as their LaTeX.
    await waitFor(() => expect(screen.getByLabelText('2x')).toBeInTheDocument())
    expect(screen.getByText('x^2')).toBeInTheDocument()
    expect(document.querySelector('em')?.textContent).toBe('rien')
  })
})

describe('Choices', () => {
  test('keep their buttons when the question is read again, with the focus', async () => {
    const [entries, setEntries] = createSignal<[string, string][]>([
      ['a', 'Alpha'],
      ['b', 'Beta'],
    ])
    render(() => (
      <Choices
        entries={entries()}
        single
        group="kept"
        selection={['a']}
        readOnly={false}
        onChange={() => {}}
      />
    ))
    const button = await screen.findByLabelText<HTMLInputElement>('Alpha')
    button.focus()
    setEntries([
      ['a', 'Alpha'],
      ['b', 'Gamma'],
    ])
    await waitFor(() => expect(labels()).toEqual(['Alpha', 'Gamma']))
    expect(button.isConnected).toBe(true)
    expect(document.activeElement === button).toBe(true)
    expect(button.checked).toBe(true)
  })
})

describe('MultipleChoice with a grade function', () => {
  test('still grades with the function', async () => {
    render(() => (
      <MultipleChoice
        id="grade"
        prompt={<p>?</p>}
        choices={choices}
        grade={(sel) => sel.equals(['d'])}
      />
    ))
    await waitFor(() => expect(screen.getAllByRole('checkbox')).toHaveLength(4))
    choose('Delta')
    submit()
    await waitFor(() => expect(stored('grade')).toMatchObject({ correct: true }))
  })
})

describe('MultipleChoice with shuffle', () => {
  const order = async (id: string, shuffle: boolean) => {
    const { unmount } = render(() => (
      <MultipleChoice id={id} prompt={<p>?</p>} choices={choices} answer="a" shuffle={shuffle} />
    ))
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(4))
    const result = labels()
    unmount()
    return result
  }

  test('keeps the given order without shuffle', async () => {
    expect(await order('ordered', false)).toEqual(['Alpha', 'Beta', 'Gamma', 'Delta'])
  })

  test('shuffles in the same order on every render', async () => {
    const first = await order('shuffled', true)
    expect(first.toSorted()).toEqual(['Alpha', 'Beta', 'Delta', 'Gamma'])
    expect(await order('shuffled', true)).toEqual(first)
  })
})

test('MultipleChoice keeps its wrong answers, which mastery counts', () => {
  expect(MultipleChoice.config.options).toEqual({ softDelete: true })
})

describe('MultipleChoice after a wrong answer', () => {
  const answerWrong = async (id: string, allowResubmissions: boolean) => {
    render(() => (
      <MultipleChoice
        id={id}
        prompt={<p>?</p>}
        choices={choices}
        answer="b"
        options={{ allowResubmissions }}
      />
    ))
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(4))
    choose('Alpha')
    submit()
    await waitFor(() => expect(stored(id)).toMatchObject({ correct: false }))
  }

  test('lets the student change the answer when resubmissions are allowed', async () => {
    await answerWrong('resubmit', true)
    expect(screen.getByLabelText<HTMLInputElement>('Beta').disabled).toBe(false)
    // Submissions are throttled to one a second, and the saved answer reloads meanwhile.
    await new Promise((resolve) => setTimeout(resolve, 1000))
    choose('Beta')
    submit()
    await waitFor(() => expect(stored('resubmit')).toMatchObject({ correct: true }))
  })

  test('locks the answer otherwise', async () => {
    await answerWrong('locked', false)
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('Beta').disabled).toBe(true))
  })
})

describe('MultipleChoice without a question', () => {
  test('refuses it, even after a message of the coach', async () => {
    render(() => <MultipleChoice id="no-question" prompt={null} choices={choices} answer="a" />)
    await waitFor(() =>
      expect(document.body.textContent).toContain('A multiple choice needs its question in prompt'),
    )
  })
})
