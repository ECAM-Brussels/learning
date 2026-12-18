import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { createSignal } from 'solid-js'
import { repl } from './fakeRepl'

await mock.module('@solidjs/router', () => ({
  useLocation: () => ({ pathname: '/course/page' }),
}))

const { default: Python } = await import('./Python')

beforeEach(() => repl.reset())

describe('Python', () => {
  test('shows progress, then the result and what was printed', async () => {
    repl.outputs['print(1)\n2'] = { stdout: '1', result: '2', format: 'text' }
    render(() => <Python value={'print(1)\n2'} />)
    await waitFor(() => expect(screen.getByText('Chargement de Pyodide...')).toBeInTheDocument())
    repl.release()
    await waitFor(() => expect(screen.getByText('Résultat:')).toBeInTheDocument())
    expect(screen.queryByText('Chargement de Pyodide...')).toBeNull()
    expect(screen.getByText('Console:').nextElementSibling).toHaveTextContent('1')
    expect(screen.getByText('Résultat:').nextElementSibling).toHaveTextContent('2')
    expect(screen.queryByText('Erreur:')).toBeNull()
  })

  test('shows errors', async () => {
    repl.outputs['1/0'] = { error: 'ZeroDivisionError' }
    render(() => <Python value="1/0" />)
    repl.release()
    await waitFor(() => expect(screen.getByText('Erreur:')).toBeInTheDocument())
    expect(screen.getByText('ZeroDivisionError').parentElement).toHaveClass('bg-red-50')
    expect(screen.queryByText('Résultat:')).toBeNull()
    expect(screen.queryByText('Console:')).toBeNull()
  })

  test('has the coach explain an error in French when asked, with its line', async () => {
    const error =
      'Traceback (most recent call last):\n  File "<exec>", line 2, in <module>\n    print(y)\nNameError: name \'y\' is not defined'
    repl.outputs['x = 1\nprint(y)'] = { error }
    render(() => <Python value={'x = 1\nprint(y)'} explain />)
    repl.release()
    await waitFor(() => expect(screen.getByText('Erreur:')).toBeInTheDocument())
    const help = screen.getByText(/Python ne connaît pas/)
    expect(help).toHaveTextContent(/^Ligne 2 : Python ne connaît pas y : donne-lui/)
    expect(help.querySelector('code')).toHaveTextContent('y')
    const folded = screen.getByText(/NameError/).closest('details')
    expect(folded).not.toBeNull()
    expect(folded?.open).toBe(false)
    expect(folded?.querySelector('summary')).toHaveTextContent("Message d'erreur de Python")
  })

  const traceback = (line: number, message: string) =>
    `Traceback (most recent call last):\n  File "<exec>", line ${line}\n    …\n${message}`

  test('holds back the errors of the line being typed, showing what the code last gave', async () => {
    repl.outputs['x = 1\nprint(x)'] = { stdout: '1' }
    repl.outputs['x = 1\nprint(x'] = { error: traceback(2, "SyntaxError: '(' was never closed") }
    const [code, setCode] = createSignal('x = 1\nprint(x)')
    const [typed, setTyped] = createSignal<number | undefined>(2)
    render(() => <Python value={code()} holdLine={typed()} explain />)
    repl.release()
    await waitFor(() => expect(screen.getByText('Console:')).toBeInTheDocument())

    setCode('x = 1\nprint(x')
    await waitFor(() => expect(repl.runs).toHaveLength(2))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByText('Erreur:')).toBeNull()
    expect(screen.queryByText(/jamais fermé/)).toBeNull()
    expect(screen.getByText('Console:').nextElementSibling).toHaveTextContent('1')
    expect(screen.queryByText(/avant l'erreur/)).toBeNull()

    setTyped(undefined)
    await waitFor(() => expect(screen.getByText(/jamais fermé/)).toBeInTheDocument())
    expect(screen.getByText(/avant l'erreur/)).toBeInTheDocument()
    expect(screen.getByText('Console:').closest('.opacity-40')).not.toBeNull()
  })

  test('shows at once the errors of other lines, and what the failing run printed', async () => {
    repl.outputs['print(1)\nprint(y)\nz'] = {
      stdout: '1',
      error: traceback(2, "NameError: name 'y' is not defined"),
    }
    render(() => <Python value={'print(1)\nprint(y)\nz'} holdLine={3} />)
    repl.release()
    await waitFor(() => expect(screen.getByText('Erreur:')).toBeInTheDocument())
    expect(screen.getByText('Console:').nextElementSibling).toHaveTextContent('1')
    expect(screen.getByText('Console:').closest('.opacity-40')).toBeNull()
    expect(screen.queryByText(/avant l'erreur/)).toBeNull()
  })

  test('shows only the error unless asked to explain it', async () => {
    repl.outputs['1/0'] = {
      error:
        'Traceback (most recent call last):\n  File "<exec>", line 1, in <module>\n    1/0\nZeroDivisionError: division by zero',
    }
    render(() => <Python value="1/0" />)
    repl.release()
    await waitFor(() => expect(screen.getByText('Erreur:')).toBeInTheDocument())
    expect(screen.queryByText(/divise par zéro/)).toBeNull()
    expect(screen.getByText(/ZeroDivisionError/).closest('details')).toBeNull()
  })

  test('renders LaTeX results with KaTeX', async () => {
    repl.outputs.x = { result: 'x^2', format: 'latex' }
    const { container } = render(() => <Python value="x" math />)
    repl.release()
    await waitFor(() => expect(container.querySelector('.katex')).not.toBeNull())
    expect(repl.runs).toEqual([{ code: 'x', options: { math: true } }])
  })

  test('shows an image result above the console, as a figure rather than a result', async () => {
    repl.outputs.plot = { stdout: 'tracé', result: 'data:image/png;base64,AAAA', format: 'image' }
    render(() => <Python value="plot" />)
    repl.release()
    await waitFor(() =>
      expect(screen.getByRole('img')).toHaveAttribute('src', 'data:image/png;base64,AAAA'),
    )
    const console = screen.getByText('Console:')
    expect(
      screen.getByRole('img').compareDocumentPosition(console) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.queryByText('Résultat:')).toBeNull()
  })

  test('runs without math by default and reports each output', async () => {
    const onChange = mock()
    render(() => <Python value="pass" onChange={onChange} />)
    repl.release()
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith({ status: 'done', result: '' }))
    expect(onChange.mock.calls[0]![0]).toEqual({ status: 'loading' })
    expect(repl.runs).toEqual([{ code: 'pass', options: { math: false } }])
  })

  test('runs the hidden code after the code', async () => {
    render(() => <Python value="def f(): pass" hidden="f()" />)
    expect(repl.runs).toEqual([{ code: 'def f(): pass', options: { math: false, hidden: 'f()' } }])
  })

  describe('interact', () => {
    const code = 'interact(f, x=(0, 10), c=["a", "b"], grid=True)'
    const controls = [
      { group: 0, name: 'x', kind: 'slider', min: 0, max: 10, step: 1, value: 5 },
      { group: 0, name: 'c', kind: 'dropdown', options: ['a', 'b'], value: 0 },
      { group: 0, name: 'grid', kind: 'checkbox', value: true },
    ]
    const lastWidgets = () => repl.runs.at(-1)?.options?.widgets

    test('draws its controls, and runs the code again with the value of the one moved', async () => {
      repl.outputs[code] = { stdout: '25', controls }
      render(() => <Python value={code} />)
      repl.release()
      const slider = await waitFor(() => screen.getByLabelText<HTMLInputElement>('x'))
      expect(slider.value).toBe('5')
      expect(screen.getByText('Console:').nextElementSibling).toHaveTextContent('25')
      slider.value = '7'
      fireEvent.input(slider)
      await waitFor(() => expect(lastWidgets()).toEqual({ '0.x': 7 }))
      fireEvent.change(screen.getByLabelText('c'), { target: { selectedIndex: 1 } })
      await waitFor(() => expect(lastWidgets()).toEqual({ '0.x': 7, '0.c': 1 }))
      fireEvent.click(screen.getByLabelText('grid'))
      await waitFor(() => expect(lastWidgets()).toEqual({ '0.x': 7, '0.c': 1, '0.grid': false }))
      expect(screen.getByLabelText<HTMLInputElement>('x').value).toBe('7')
    })

    test('keeps the last output during a run, and runs only the latest values after it', async () => {
      repl.outputs[code] = { stdout: '25', controls }
      render(() => <Python value={code} />)
      repl.release()
      const slider = await waitFor(() => screen.getByLabelText<HTMLInputElement>('x'))
      repl.reset()
      repl.outputs[code] = { stdout: '36', controls }
      slider.value = '6'
      fireEvent.input(slider)
      await waitFor(() => expect(screen.getByText('Chargement de Pyodide...')).toBeInTheDocument())
      expect(screen.getByText('Console:').nextElementSibling).toHaveTextContent('25')
      for (const value of ['7', '8']) {
        slider.value = value
        fireEvent.input(slider)
      }
      expect(repl.runs.map((run) => run.options?.widgets)).toEqual([{ '0.x': 6 }])
      repl.release()
      await waitFor(() => expect(lastWidgets()).toEqual({ '0.x': 8 }))
      expect(repl.runs).toHaveLength(2)
      await waitFor(() =>
        expect(screen.getByText('Console:').nextElementSibling).toHaveTextContent('36'),
      )
    })
  })
})
