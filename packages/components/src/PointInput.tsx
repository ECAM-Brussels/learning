import { clientOnly, type JSX } from '@solidjs/web'
import { Board } from './Board'

const CoordinatesField = clientOnly(() => import('./CoordinatesField'), { lazy: true })

/**
 * A point to place on a grid, dragged or given by its coordinates from the keyboard,
 * in the two boxes of a math field, `C(x ; y)` (`CoordinatesField`): `onChange` reports where it goes, snapped to whole units.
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
      <p class="text-center">
        <CoordinatesField
          name={props.name}
          value={props.value}
          readonly={props.readOnly}
          onInput={([x, y]) => {
            if (x !== undefined || y !== undefined)
              props.onChange([x ?? position()[0], y ?? position()[1]])
          }}
        />
      </p>
    </div>
  )
}
