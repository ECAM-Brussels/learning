import { type JSX } from '@solidjs/web'
import { Board } from './Board'
import { Latex } from './Latex'

/**
 * A point to place on a grid, dragged or given by its coordinates in two fields,
 * from the keyboard: `onChange` reports where it goes, snapped to whole units.
 * It starts at `value`, or `start` until there is one.
 * The children, a function of the point, draw what follows it, such as the sides of a triangle.
 * A step binds it to its state, `value={ctx.state.current.C}`, `onChange={(C) => ctx.state.set('C', C)}`,
 * and a conversation test answers its fields as one, `answers(Step, '4 ; 2')`.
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
  // A copy, read where it is tracked: the value may be a step's store, which Board.Point's effect reads untracked.
  const position = (): [number, number] => {
    const [x, y] = props.value ?? props.start
    return [x, y]
  }
  const fields: HTMLInputElement[] = []
  const parse = (text: string) => {
    const n = Number(text.replace(',', '.'))
    return text.trim() === '' || !Number.isFinite(n) ? undefined : Math.round(n)
  }
  // The other coordinate is read from its field: the value it was typed into may not be flushed yet.
  const typed = (i: 0 | 1) => {
    const next = [0, 1].map((j) => parse(fields[j]?.value ?? '') ?? position()[j]!)
    if (parse(fields[i]?.value ?? '') !== undefined) props.onChange(next as [number, number])
  }
  const field = (i: 0 | 1) => (
    <input
      ref={(el) => (fields[i] = el)}
      type="text"
      inputmode="numeric"
      class="w-12 rounded-sm border border-slate-300 px-1 text-center"
      aria-label={`${i === 0 ? 'Abscisse' : 'Ordonnée'} de ${props.name}`}
      data-field={props.name}
      data-part={i}
      value={props.value ? String(props.value[i]) : ''}
      readonly={props.readOnly}
      onInput={() => typed(i)}
    />
  )
  return (
    <div class="my-2">
      <Board
        axis
        grid
        keepAspectRatio
        showNavigation={false}
        boundingBox={props.boundingBox}
        class="mx-auto size-100"
      >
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
