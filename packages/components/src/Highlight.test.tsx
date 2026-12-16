import { render, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { createSignal } from 'solid-js'
import { Highlight, hl } from './Highlight'
import HighlightImplementation from './HighlightImplementation'

const code = (container: HTMLElement) => container.querySelector('pre')!
const lines = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-line]'))
const coloured = (container: HTMLElement) =>
  waitFor(() => expect(code(container).querySelector('span[style*="color"]')).not.toBeNull())

describe('Highlight', () => {
  test('colours the code as GitHub Light does, as the editors do', async () => {
    const { container } = render(() => <HighlightImplementation code="x = 1" lang="python" />)
    await coloured(container)
    expect(code(container)).toHaveTextContent('x = 1')
    // `=` is a keyword's red in GitHub Light, and `1` a constant's blue.
    const colours = Array.from(code(container).querySelectorAll<HTMLElement>('span[style]')).map(
      (span) => [span.textContent.trim(), span.style.color.toLowerCase()],
    )
    expect(colours).toContainEqual(['=', '#d73a49'])
    expect(colours).toContainEqual(['1', '#005cc5'])
  })

  test('numbers its lines, as the editor does', async () => {
    const { container } = render(() => (
      <HighlightImplementation code={'a = 1\n\nb = 2'} lang="python" />
    ))
    await coloured(container)
    expect(container.querySelector('[aria-hidden]')!.textContent).toBe('123')
    expect(lines(container).map((line) => line.textContent)).toEqual(['a = 1', '', 'b = 2'])
  })

  test('highlights the lines it is given, counted from the end when negative', async () => {
    const { container } = render(() => (
      <HighlightImplementation code={'a\nb\nc'} lang="python" highlight={[1, -1]} />
    ))
    await coloured(container)
    const marked = lines(container).filter((line) => line.classList.contains('bg-sky-100/50'))
    expect(marked.map((line) => line.textContent)).toEqual(['a', 'c'])
  })

  test('shows the code, uncoloured, while its grammar loads, and for a language Shiki lacks', async () => {
    const { container } = render(() => <HighlightImplementation code="ok" lang="nothing" />)
    await waitFor(() => expect(code(container)).toHaveTextContent('ok'))
    expect(lines(container)).toHaveLength(1)
  })

  test('reads TypeScript with JSX', async () => {
    const { container } = render(() => (
      <HighlightImplementation code="const a: number = <div />" lang="tsx" />
    ))
    await coloured(container)
    const tag = Array.from(code(container).querySelectorAll<HTMLElement>('span[style]')).find(
      (span) => span.textContent === 'div',
    )
    expect(tag?.style.color.toLowerCase()).toBe('#22863a')
  })

  test('follows the code it is given', async () => {
    const [source, setSource] = createSignal('a = 1')
    const { container } = render(() => <HighlightImplementation code={source()} lang="python" />)
    await coloured(container)
    setSource('b = 2')
    await waitFor(() => expect(code(container)).toHaveTextContent('b = 2'))
  })

  test('takes a class', async () => {
    const { container } = render(() => (
      <HighlightImplementation code="a" lang="python" class="text-xs" />
    ))
    await waitFor(() => expect(container.querySelector('[data-code]')).toHaveClass('text-xs'))
  })

  test('loads lazily on the client', async () => {
    const { container } = render(() => <Highlight code="print(1)" lang="python" />)
    await coloured(container)
    expect(code(container)).toHaveTextContent('print(1)')
  })

  test('the hl template dedents its code', async () => {
    const { container } = render(
      () => hl('python')`
      def f():
          return ${1 + 1}
    `,
    )
    await coloured(container)
    expect(lines(container).map((line) => line.textContent)).toEqual(['def f():', '    return 2'])
  })
})
