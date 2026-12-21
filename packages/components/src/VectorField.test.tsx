import { fireEvent, render } from '@solidjs/testing-library'
import { describe, expect, mock, test } from 'bun:test'
import './fakeMathfield'
import type { FakeMathfield } from './fakeMathfield'

const { VectorField, vectorFieldLatex } = await import('./VectorField')
const { MathNotation } = await import('./MathNotation')

const field = (container: HTMLElement) => container.querySelector<FakeMathfield>('math-field')!

describe('VectorField', () => {
  test('shows a column with a box for each component, in the course’s delimiters', () => {
    const { container } = render(() => (
      <MathNotation matrixDelimiters="parentheses">
        <VectorField dimension={3} value="" />
      </MathNotation>
    ))
    expect(field(container).value).toBe(
      '\\begin{pmatrix}\\placeholder[x1]{}\\\\\\placeholder[x2]{}\\\\\\placeholder[x3]{}\\end{pmatrix}',
    )
  })

  test('gives its boxes as its value, or nothing while they are empty', () => {
    const onInput = mock((e: { currentTarget: { value: string } }) => e.currentTarget.value)
    const { container } = render(() => <VectorField dimension={2} value="" onInput={onInput} />)
    const mf = field(container)
    mf.value = vectorFieldLatex(['1', '-2'])
    fireEvent.input(mf)
    expect(onInput.mock.results.at(-1)?.value).toBe(vectorFieldLatex(['1', '-2']))
    mf.value = vectorFieldLatex(['', ''])
    fireEvent.input(mf)
    expect(onInput.mock.results.at(-1)?.value).toBe('')
  })
})
