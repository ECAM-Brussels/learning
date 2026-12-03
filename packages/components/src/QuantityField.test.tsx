import { fireEvent, render } from '@solidjs/testing-library'
import { describe, expect, mock, test } from 'bun:test'
import { createSignal, flush } from 'solid-js'
import './fakeMathfield'
import type { FakeMathfield } from './fakeMathfield'

const { QuantityField, quantityFieldLatex } = await import('./QuantityField')

const field = (container: HTMLElement) => container.querySelector<FakeMathfield>('math-field')!

describe('QuantityField', () => {
  test('shows two empty boxes, in a field where only they can be edited', () => {
    const { container } = render(() => <QuantityField value="" />)
    expect(field(container).value).toBe(quantityFieldLatex())
    expect(field(container)).toHaveAttribute('read-only')
  })

  test('gives both boxes as its value, or nothing while they are empty', () => {
    const onInput = mock((e: { currentTarget: { value: string } }) => e.currentTarget.value)
    const { container } = render(() => <QuantityField value="" onInput={onInput} />)
    const mf = field(container)
    mf.value = quantityFieldLatex('90', 'km/h')
    fireEvent.input(mf)
    expect(onInput.mock.results.at(-1)?.value).toBe(quantityFieldLatex('90', 'km/h'))
    mf.value = quantityFieldLatex()
    fireEvent.input(mf)
    expect(onInput.mock.results.at(-1)?.value).toBe('')
  })

  test('follows its value without resetting what is already shown', () => {
    const [value, setValue] = createSignal(quantityFieldLatex('1', 'm'))
    const { container } = render(() => <QuantityField value={value()} />)
    const mf = field(container)
    setValue(quantityFieldLatex('2', 's'))
    flush()
    expect(mf.value).toBe(quantityFieldLatex('2', 's'))
    mf.value = quantityFieldLatex('3', 's')
    mf.setValues = []
    setValue(quantityFieldLatex('3', 's'))
    flush()
    expect(mf.setValues).toEqual([])
  })

  test('locks its boxes when read-only', () => {
    const [readonly, setReadonly] = createSignal(false)
    const { container } = render(() => <QuantityField value="" readonly={readonly()} />)
    expect(field(container).locked).toEqual({ magnitude: false, unit: false })
    setReadonly(true)
    flush()
    expect(field(container).locked).toEqual({ magnitude: true, unit: true })
  })

  test('cannot be edited once read-only, even made so before it is in the document', () => {
    const [readonly, setReadonly] = createSignal(false)
    const { container } = render(() => <QuantityField value="" readonly={readonly()} />)
    expect(field(container)).not.toHaveAttribute('disabled')
    setReadonly(true)
    flush()
    expect(field(container)).toHaveAttribute('disabled')
    const detached = document.createElement('div')
    render(() => <QuantityField value={quantityFieldLatex('30', 'km')} readonly />, {
      container: detached,
    })
    document.body.append(detached)
    expect(field(detached)).toHaveAttribute('disabled')
    detached.remove()
  })

  test('Enter submits its form', () => {
    const onSubmit = mock((e: SubmitEvent) => e.preventDefault())
    const { container } = render(() => (
      <form onSubmit={onSubmit}>
        <QuantityField value="" />
      </form>
    ))
    fireEvent.keyDown(field(container), { key: 'Enter' })
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
