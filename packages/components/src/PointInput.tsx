import { type JSX } from '@solidjs/web'
import { Board } from './Board'
import { Latex } from './Latex'

/**
 * A point to place on a grid, dragged or given by its coordinates in two fields,
 * from the keyboard: `onChange` reports where it goes, snapped to whole units.
 * It starts at `value`, or `start` until there is one.
 * The children, a function of the point, draw what follows it, such as the sides of a triangle.
 * A step binds it to its state, `value={ctx.state.current.C}`, `onChange={(C) => ctx.state.set('C', C)}`,
 * and a conversation test answers its fields in order, `answers(Step, '4', '2')`.
 *
 * @example
 * <PointInput name="C" boundingBox={[-2, 7, 5, -1]} start={[1, 3]} value={C()} onChange={setC}>
 *   {(C) => <Board.Polygon points={[[0, 0], [4, 5], C]} />}
 * </PointInput>
 */
export function PointInput(props: {
  name: string
  /** The visible part of the grid, `[xmin, ymax, xmax, ymin]`. */
  boundingBox: [number, number, number, number]
  start: [number, number]
  value?: [number, number]
  onChange: (value: [number, number]) => void
  readOnly?: boolean
  children?: (point: JXG.Point) => JSX.Element
}) {
  const position = () => props.value ?? props.start
  const typed = (i: 0 | 1, text: string) => {
    const n = Number(text.replace(',', '.'))
    if (text.trim() === '' || !Number.isFinite(n)) return
    const next: [number, number] = [...position()]
    next[i] = Math.round(n)
    props.onChange(next)
  }
  const field = (i: 0 | 1) => (
    <input
      type="text"
      inputmode="numeric"
      class="w-12 rounded-sm border border-slate-300 px-1 text-center"
      aria-label={`${i === 0 ? 'Abscisse' : 'Ordonnée'} de ${props.name}`}
      data-field={props.name}
      value={props.value ? String(props.value[i]) : ''}
      readonly={props.readOnly}
      onInput={(event) => typed(i, event.currentTarget.value)}
    />
  )
  return (
    <div class="my-2">
      <Board axis grid boundingBox={props.boundingBox} class="mx-auto size-100">
        <Board.Point
          position={position()}
          name={props.name}
          snapToGrid
          fixed={props.readOnly ?? false}
          showInfobox={false}
          onDrag={(P) => props.onChange([Math.round(P.X()), Math.round(P.Y())])}
        >
          {(P) => props.children?.(P)}
        </Board.Point>
      </Board>
      <p class="flex items-center justify-center gap-1">
        <Latex value={props.name} /> ( {field(0)} ; {field(1)} )
      </p>
    </div>
  )
}
