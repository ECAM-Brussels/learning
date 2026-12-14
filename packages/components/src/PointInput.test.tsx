import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, mock, test } from 'bun:test'
import { createSignal, flush } from 'solid-js'
import { drag } from './jsxgraphStubs'

const { PointInput } = await import('./PointInput')
const { Board } = await import('./Board')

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
  return { C, onChange }
}

describe('PointInput', () => {
  test('starts at its start, its fields empty, its children following the point', async () => {
    await renderInput()
    expect(xy(point())).toEqual([1, 1])
    expect(screen.getByLabelText<HTMLInputElement>('Abscisse de C').value).toBe('')
    expect((elements('segment')[0] as JXG.Line).point2).toBe(point())
  })

  test('a drag fills the fields with whole coordinates', async () => {
    const { C } = await renderInput()
    drag(point(), [4, 5])
    flush()
    expect(C()).toEqual([4, 5])
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLInputElement>('Ordonnée de C').value).toBe('5'),
    )
  })

  test('typed coordinates move the point', async () => {
    const { C } = await renderInput()
    fireEvent.input(Object.assign(screen.getByLabelText('Abscisse de C'), { value: '3' }))
    flush()
    fireEvent.input(Object.assign(screen.getByLabelText('Ordonnée de C'), { value: '-1,0' }))
    flush()
    expect(C()).toEqual([3, -1])
    await waitFor(() => expect(xy(point())).toEqual([3, -1]))
  })

  test('ignores what is not a number', async () => {
    const { onChange } = await renderInput()
    fireEvent.input(Object.assign(screen.getByLabelText('Abscisse de C'), { value: 'a' }))
    expect(onChange).not.toHaveBeenCalled()
  })

  test('read-only, the point is fixed and the fields locked', async () => {
    await renderInput(true)
    expect(point().getAttribute('fixed')).toBe(true)
    expect(screen.getByLabelText<HTMLInputElement>('Abscisse de C').readOnly).toBe(true)
  })
})
