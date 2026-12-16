import { render, screen, waitFor } from '@solidjs/testing-library'
import { expect, test } from 'bun:test'

await import('./exercise/test.mocks')
const { tex } = await import('./tex')
const { expr } = await import('./expr')

test('tex writes the decimals of its values as a French page does, with a comma', async () => {
  render(() => <p data-testid="formula">{tex`x \approx ${expr('0.84')} = ${1.5}`}</p>)
  await waitFor(() =>
    expect(screen.getByTestId('formula').textContent).toBe('x \\approx 0{,}84 = 1{,}5'),
  )
})

test('tex.inline keeps a formula within the text, even written on several lines', async () => {
  render(() => (
    <p>
      <span data-testid="inline">{tex.inline`a +
        b`}</span>
      <span data-testid="plain">{tex`a +
        b`}</span>
    </p>
  ))
  const display = (id: string) =>
    screen.getByTestId(id).querySelector('[data-display]')?.getAttribute('data-display')
  await waitFor(() => expect(display('plain')).toBe('block'))
  expect(display('inline')).toBe('inline')
})
