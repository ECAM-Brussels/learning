import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { createSignal, flush } from 'solid-js'
import { repl } from './fakeRepl'

// Monaco needs a real browser: stand in with a textarea that passes on what it is given.
// CodeMirror runs in happy-dom but has its own file (CodeMirror.test.tsx):
// once it has been mounted, later DOM updates in the same file take seconds.
const starts: unknown[] = []
await mock.module('./Code/Monaco', () => ({
  default: (props: {
    children: string
    readOnly?: boolean
    start?: unknown
    onChange?: (v: string) => void
    onReady?: () => void
  }) => {
    starts.push(props.start)
    queueMicrotask(() => props.onReady?.())
    return (
      <textarea
        data-testid="editor"
        value={props.children}
        readonly={props.readOnly}
        onInput={(e) => props.onChange?.(e.currentTarget.value)}
      />
    )
  },
}))

const { Code, code } = await import('./Code')
const { Form } = await import('./Form')

beforeEach(() => {
  repl.reset()
  starts.length = 0
})

/** The highlighted code that starts the editor, while it hasn't. */
const highlighted = () => screen.findByRole('textbox', { name: 'Code' })
const editor = async () => {
  if (!screen.queryByTestId('editor')) fireEvent.click(await highlighted())
  return waitFor(() => screen.getByTestId<HTMLTextAreaElement>('editor'))
}
const type = async (text: string) => fireEvent.input(await editor(), { target: { value: text } })
const runButton = () => screen.getByRole('button', { name: '▶' })
// Without the element the page goes in: a failing match prints it, and printing happy-dom's runs out of memory.
const lastRun = () => {
  const run = repl.runs.at(-1)
  if (!run) return undefined
  const { preview: _, ...options } = run.options ?? {}
  return { ...run, options }
}

describe('Code', () => {
  test('shows the code and reports edits', async () => {
    const onChange = mock()
    render(() => (
      <Code lang="python" onChange={onChange}>
        x = 1
      </Code>
    ))
    expect(await editor()).toHaveValue('x = 1')
    await type('x = 2')
    expect(onChange).toHaveBeenCalledWith('x = 2')
  })

  test('shows the code highlighted, and starts the editor only once it is clicked', async () => {
    render(() => <Code lang="python">x = 1</Code>)
    const code = await highlighted()
    await waitFor(() => expect(code).toHaveTextContent('x = 1'))
    expect(screen.queryByTestId('editor')).toBeNull()
    fireEvent.click(code)
    await waitFor(() => expect(screen.getByTestId('editor')).toHaveValue('x = 1'))
    // The editor replaces the highlighted code once it shows.
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Code' })).toBeNull())
    expect(starts).toEqual([{ line: 1, column: 1 }])
  })

  test('starts the editor when the code is reached with the keyboard', async () => {
    render(() => <Code lang="python">x = 1</Code>)
    fireEvent.focus(await highlighted())
    await waitFor(() => expect(screen.getByTestId('editor')).toHaveValue('x = 1'))
    expect(starts).toEqual([{ line: 1, column: 1 }])
  })

  test("code that can't be edited never starts an editor", async () => {
    render(() => (
      <Code lang="python" readOnly>
        x = 1
      </Code>
    ))
    await waitFor(() => expect(screen.getByText('x = 1')).toBeInTheDocument())
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  test('a pencil marks the code that can be edited, and only that code', async () => {
    render(() => (
      <>
        <Code lang="python">x = 1</Code>
        <Code lang="python" readOnly>
          y = 1
        </Code>
      </>
    ))
    await waitFor(() => expect(screen.getByText('y = 1')).toBeInTheDocument())
    const marked = Array.from(
      document.querySelectorAll('[data-code]'),
      (code) => code.querySelector('[data-editable]') !== null,
    )
    expect(marked).toEqual([true, false])
  })

  test('does not run the code unless asked', async () => {
    render(() => <Code lang="python">x = 1</Code>)
    await editor()
    expect(repl.runs).toEqual([])
    expect(screen.queryByRole('button', { name: '▶' })).toBeNull()
  })

  test('runs the code as it changes in automatic mode', async () => {
    repl.outputs['1 + 1'] = { result: '2' }
    render(() => (
      <Code lang="python" run>
        1 + 1
      </Code>
    ))
    await editor()
    repl.release()
    await waitFor(() => expect(screen.getByText('Résultat:')).toBeInTheDocument())
    expect(screen.getByText('2')).toBeInTheDocument()
    await type('2 + 2')
    await waitFor(() => expect(repl.runs.map((r) => r.code)).toEqual(['1 + 1', '2 + 2']))
  })

  test('in manual mode, runs the given code first and the editor only on ▶', async () => {
    render(() => (
      <Code lang="python" run="print('prêt')" mode="manual" math>
        1 + 1
      </Code>
    ))
    await waitFor(() =>
      expect(repl.runs).toEqual([{ code: "print('prêt')", options: { math: true } }]),
    )
    await type('3 + 3')
    await new Promise((r) => setTimeout(r, 10))
    expect(repl.runs).toHaveLength(1)
    const run = runButton()
    repl.release()
    await waitFor(() => expect(run).toBeEnabled())
    fireEvent.click(run)
    await waitFor(() => expect(repl.runs.map((r) => r.code)).toEqual(["print('prêt')", '3 + 3']))
  })

  test('asks for the lines input() reads when the code calls it, and runs with them', async () => {
    render(() => (
      <Code lang="python" run>
        x = 1
      </Code>
    ))
    await editor()
    expect(screen.queryByLabelText('Entrées du programme, une par ligne')).toBeNull()
    await type('name = input()\nprint(name)')
    const box = await screen.findByLabelText<HTMLTextAreaElement>(
      'Entrées du programme, une par ligne',
    )
    fireEvent.input(box, { target: { value: 'Alice\nBob\n' } })
    await waitFor(() =>
      expect(repl.runs.at(-1)).toEqual({
        code: 'name = input()\nprint(name)',
        options: { math: false, stdin: ['Alice', 'Bob'] },
      }),
    )
  })

  test('runs JavaScript with its page, and asks for the lines prompt() reads', async () => {
    render(() => (
      <Code lang="typescript" run html="<p></p>">
        const x: number = 1
      </Code>
    ))
    await editor()
    await waitFor(() =>
      expect(lastRun()).toEqual({
        code: 'const x: number = 1',
        options: { lang: 'typescript', html: '<p></p>' },
      }),
    )
    await type('input()')
    expect(screen.queryByLabelText('Entrées du programme, une par ligne')).toBeNull()
    await type('console.log(prompt())')
    const box = await screen.findByLabelText('Entrées du programme, une par ligne')
    fireEvent.input(box, { target: { value: 'Alice' } })
    await waitFor(() => expect(lastRun()?.options).toMatchObject({ stdin: ['Alice'] }))
  })

  test('runs a component with its framework and root', async () => {
    render(() => (
      <Code lang="tsx" run framework="react" root="Counter">
        {'const Counter = () => <p />'}
      </Code>
    ))
    await editor()
    await waitFor(() =>
      expect(lastRun()).toEqual({
        code: 'const Counter = () => <p />',
        options: { lang: 'tsx', framework: 'react', root: 'Counter' },
      }),
    )
  })

  test('▶ is disabled while the code runs', async () => {
    render(() => (
      <Code lang="python" run="x" mode="manual">
        x
      </Code>
    ))
    const run = await waitFor(runButton)
    await waitFor(() => expect(run).toBeDisabled())
    repl.release()
    await waitFor(() => expect(run).toBeEnabled())
  })

  test('is read-only in a read-only form, unless told otherwise', async () => {
    const [readOnly, setReadOnly] = createSignal(true)
    render(() => (
      <Form readOnly={readOnly()}>
        <Code lang="python">x = 1</Code>
        <Code lang="python" readOnly={false}>
          y = 1
        </Code>
      </Form>
    ))
    // Only the code that can be edited offers to be.
    await waitFor(() => expect(screen.getByText('y = 1')).toBeInTheDocument())
    expect(screen.getAllByRole('textbox', { name: 'Code' })).toHaveLength(1)
    fireEvent.click(await highlighted())
    const overridden = await waitFor(() => screen.getByTestId('editor'))
    expect(overridden).toHaveValue('y = 1')
    expect(overridden).not.toHaveAttribute('readonly')
    setReadOnly(false)
    flush()
    fireEvent.click(await highlighted())
    await waitFor(() => expect(screen.getAllByTestId('editor')).toHaveLength(2))
    setReadOnly(true)
    flush()
    // An editor already started stays, read-only.
    const inForm = screen.getAllByTestId('editor').find((editor) => editor !== overridden)
    expect(inForm).toHaveAttribute('readonly')
    expect(overridden).not.toHaveAttribute('readonly')
  })

  test('the code template dedents its code and passes its props', async () => {
    render(
      () =>
        code({ lang: 'python', readOnly: true })`
        def f():
            return ${1 + 1}
      `,
    )
    await waitFor(() =>
      expect(document.querySelector('pre')).toHaveTextContent('def f(): return 2'),
    )
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})
