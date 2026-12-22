import { render } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { Markdown } from './Markdown'

describe('Markdown', () => {
  test('shows maths between dollars, with a decimal comma on a French page', () => {
    const { container } = render(() => <Markdown value="Environ $0.5$, soit `0.5` en Python" />)
    expect(container.querySelector('annotation')?.textContent).toBe('0{,}5')
    expect(container.querySelector('code')?.textContent).toBe('0.5')
  })

  test('inline, shows a single paragraph without it, as a choice inside a label', () => {
    const { container } = render(() => <Markdown inline value="*rien*" />)
    expect(container.querySelector('p')).toBeNull()
    expect(container.querySelector('em')?.textContent).toBe('rien')
  })

  test('inline, keeps the paragraphs of a longer text', () => {
    const { container } = render(() => <Markdown inline value={'Un\n\nDeux'} />)
    expect(container.querySelectorAll('p')).toHaveLength(2)
  })
})
