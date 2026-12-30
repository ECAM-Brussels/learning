import { render, screen, waitFor } from '@solidjs/testing-library'
import { expect, test } from 'bun:test'

await import('../exercise/test.mocks')
const { tex } = await import('./tex')
const { expr } = await import('.')

test('tex writes the decimals of its values as a French page does, with a comma', async () => {
  render(() => <p data-testid="formula">{tex`x \approx ${expr('0.84')} = ${1.5}`}</p>)
  await waitFor(() =>
    expect(screen.getByTestId('formula').textContent).toBe('x \\approx 0{,}84 = 1{,}5'),
  )
})

test('tex writes vectors between the parentheses MathNotation asks for, and LaTeX as written', async () => {
  const { MathNotation } = await import('@learning/components')
  const { vector } = await import('.')
  render(() => (
    <MathNotation matrixDelimiters="parentheses">
      <p data-testid="vectors">{tex`${vector([1, 2])} \ne \begin{bmatrix}1\\3\end{bmatrix}`}</p>
    </MathNotation>
  ))
  await waitFor(() =>
    expect(screen.getByTestId('vectors').textContent).toBe(
      '\\begin{pmatrix}1\\\\2\\end{pmatrix} \\ne \\begin{bmatrix}1\\\\3\\end{bmatrix}',
    ),
  )
})

test('tex writes a chemical formula and an equation as chemistry, not as the text they were read from', async () => {
  const { formula } = await import('../chem/formula')
  const { reaction } = await import('../chem/reaction')
  render(() => (
    <p data-testid="chemistry">{tex`${formula('SO4^2-')} \quad ${reaction('Fe + O2 -> Fe2O3')}`}</p>
  ))
  await waitFor(() =>
    expect(screen.getByTestId('chemistry').textContent).toBe(
      `${formula('SO4^2-').latex()} \\quad ${reaction('Fe + O2 -> Fe2O3').latex()}`,
    ),
  )
})

test('a list of lines in a displayed formula is a calculation, aligned on its equals signs, with what the formula writes around it', async () => {
  render(() => (
    <p data-testid="calculation">{tex.display`${expr('2 \\cdot 2 + 1').steps()} \neq 0`}</p>
  ))
  await waitFor(() =>
    expect(screen.getByTestId('calculation').textContent).toBe(
      '\\begin{aligned} 2 \\cdot 2 + 1 &= 4 + 1 \\\\ &= 5 \\neq 0 \\end{aligned}',
    ),
  )
})
