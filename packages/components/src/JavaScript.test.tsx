import { render, screen, waitFor } from '@solidjs/testing-library'
import { beforeEach, describe, expect, test } from 'bun:test'
import { repl } from './fakeRepl'

const { default: JavaScript } = await import('./JavaScript')

beforeEach(() => repl.reset())

describe('JavaScript', () => {
  test('shows progress, then the result and what was printed', async () => {
    repl.outputs['console.log(1)\n2'] = { stdout: '1', result: '2' }
    render(() => <JavaScript value={'console.log(1)\n2'} />)
    await waitFor(() => expect(screen.getByText('Préparation du code...')).toBeInTheDocument())
    repl.release()
    await waitFor(() => expect(screen.getByText('Résultat:')).toBeInTheDocument())
    expect(screen.queryByText('Préparation du code...')).toBeNull()
    expect(screen.getByText('Console:').nextElementSibling).toHaveTextContent('1')
    expect(screen.getByText('Résultat:').nextElementSibling).toHaveTextContent('2')
  })

  test('shows errors', async () => {
    repl.outputs['null.x'] = { error: 'TypeError: null has no properties' }
    render(() => <JavaScript value="null.x" />)
    repl.release()
    await waitFor(() => expect(screen.getByText('Erreur:')).toBeInTheDocument())
    expect(screen.queryByText('Résultat:')).toBeNull()
  })

  test('runs with its language, input lines and page, and a place for the page in the component', async () => {
    const { container } = render(() => (
      <JavaScript value="prompt()" lang="typescript" stdin={['a']} html="<canvas></canvas>" />
    ))
    await waitFor(() => expect(repl.runs).toHaveLength(1))
    const { preview, ...options } = repl.runs[0]!.options!
    expect(options).toEqual({ lang: 'typescript', stdin: ['a'], html: '<canvas></canvas>' })
    expect(container.contains(preview as HTMLElement)).toBe(true)
  })
})
