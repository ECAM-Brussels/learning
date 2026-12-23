import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, mock, test } from 'bun:test'
import { createSignal, flush } from 'solid-js'
import './fakeMathfield'
import type { FakeMathfield } from './fakeMathfield'
import { drag } from './jsxgraphStubs'

const { PointInput } = await import('./PointInput')
const { coordinatesFieldLatex } = await import('./CoordinatesField')
const { Board } = await import('./Board')
// Boards load JSXGraph when first built, which defines `JXG`: these tests read its boards from the start.
await import('./jsxgraph')

const boards = () => JXG.boards as Record<string, JXG.Board>
const board = () => Object.values(boards()).at(-1)!
const elements = (type: string) =>
  (board().objectsList as JXG.GeometryElement[]).filter((el) => el.elType === type)
const point = () => elements('point').find((p) => p.getAttribute('snapToGrid')) as JXG.Point
const xy = (p: JXG.Point) => [p.X() + 0, p.Y() + 0]

async function renderInput(readOnly = false) {
  const before = Object.keys(boards()).length
  const [C, setC] = createSignal<[number, number]>()
  const onChange = mock((value: [number, number]) => setC(value))
  render(() => (
    <PointInput
      name="C"
      boundingBox={[-2, 7, 6, -2]}
      start={[1, 1]}
      value={C()}
      onChange={onChange}
      readOnly={readOnly}
    >
      {(P) => <Board.Segment from={[0, 0]} to={P} />}
    </PointInput>
  ))
  await waitFor(() => expect(Object.keys(boards()).length).toBeGreaterThan(before))
  await waitFor(() => expect(point()).toBeDefined())
  await waitFor(() => expect(field()).toBeTruthy())
  return { C, onChange }
}

const field = () => screen.getByLabelText<FakeMathfield>('Coordonnées de C')
const type = (x: string, y: string) => {
  field().value = coordinatesFieldLatex('C', x, y)
  fireEvent.input(field())
}

describe('PointInput', () => {
  test('starts at its start, its boxes empty, its children following the point', async () => {
    await renderInput()
    expect(xy(point())).toEqual([1, 1])
    expect(field().value).toBe(coordinatesFieldLatex('C'))
    expect(field()).toHaveAttribute('read-only')
    expect((elements('segment')[0] as JXG.Line).point2).toBe(point())
  })

  test('a drag fills the boxes with whole coordinates', async () => {
    const { C } = await renderInput()
    drag(point(), [4, 5])
    flush()
    expect(C()).toEqual([4, 5])
    await waitFor(() => expect(field().getPromptValue('y')).toBe('5'))
  })

  test('typed coordinates move the point', async () => {
    const { C } = await renderInput()
    type('3', '-1,0')
    flush()
    expect(C()).toEqual([3, -1])
    await waitFor(() => expect(xy(point())).toEqual([3, -1]))
  })

  test('one coordinate typed keeps the other where the point is, and fills its box', async () => {
    const { C } = await renderInput()
    type('3', '')
    flush()
    expect(C()).toEqual([3, 1])
    await waitFor(() => expect(field().getPromptValue('y')).toBe('1'))
    expect(field().getPromptValue('x')).toBe('3')
  })

  test('ignores what is not a number', async () => {
    const { onChange } = await renderInput()
    type('a', '')
    expect(onChange).not.toHaveBeenCalled()
  })

  test('read-only, the point is fixed and the boxes locked', async () => {
    await renderInput(true)
    expect(point().getAttribute('fixed')).toBe(true)
    expect(field()).toHaveAttribute('disabled')
    expect(field().locked).toEqual({ x: true, y: true })
  })
})
