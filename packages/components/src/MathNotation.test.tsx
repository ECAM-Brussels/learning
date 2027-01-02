import { render } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { Latex } from './Latex'
import { MathNotation } from './MathNotation'

/** The form of the vector shown, by the nearest choice around it. */
const findForm = (container: HTMLElement) =>
  container.querySelector('.vec-bold')?.closest('[class*="--vec-bold"]')?.className

describe('MathNotation', () => {
  test('shows the vectors of its formulas in bold when a course asks for it', () => {
    const { container } = render(() => (
      <MathNotation vectors="bold">
        <Latex value="\vec{x}" />
      </MathNotation>
    ))
    expect(findForm(container)).toContain('[--vec-bold:inline]')
  })

  test('keeps the vectors of the course around it, unless it chooses its own', () => {
    const { container } = render(() => (
      <MathNotation vectors="bold">
        <MathNotation matrixDelimiters="parentheses">
          <p>
            <Latex value="\vec{x}" />
          </p>
        </MathNotation>
        <MathNotation vectors="arrow">
          <section>
            <Latex value="\vec{x}" />
          </section>
        </MathNotation>
      </MathNotation>
    ))
    expect(findForm(container.querySelector('p')!)).toContain('[--vec-bold:inline]')
    expect(findForm(container.querySelector('section')!)).toContain('[--vec-bold:none]')
  })

  test('adds nothing around a page whose course chooses no form', () => {
    const { container } = render(() => (
      <MathNotation matrixDelimiters="parentheses">
        <p>Text</p>
      </MathNotation>
    ))
    expect(container.firstElementChild?.tagName).toBe('P')
  })
})
