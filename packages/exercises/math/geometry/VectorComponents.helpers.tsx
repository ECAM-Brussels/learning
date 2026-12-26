import { Board } from '@learning/components'
import { type Expression, schemas, vector, type Vector } from '@learning/core'
import * as v from 'valibot'
import { drawable } from './distance'

/** The data of `VectorFromPoints`: the points `A` and `B`. */
export const VectorFromPointsData = v.pipe(
  v.object({
    /** The coordinates of `A`, such as `['1', '-2']`. */
    A: schemas.point,
    /** The coordinates of `B`. */
    B: schemas.point,
    /** Whether the arrow from `A` to `B` is drawn on a grid. */
    figure: v.optional(v.boolean(), false),
  }),
  v.check(
    ({ A, B, figure }) => !figure || (drawable(A) && drawable(B)),
    'A figure needs numbers as coordinates: remove figure',
  ),
)

/** Whether the components the student gave are those of `expected`. */
export const gaveVector = (
  { attemptX, attemptY }: { attemptX: Expression<'output'>; attemptY: Expression<'output'> },
  expected: Vector,
) => vector([attemptX, attemptY]).isEqual(expected)

/** Whether the point the student placed is `expected`. */
export const samePoint = (placed: [number, number], expected: [number, number]) =>
  placed[0] === expected[0] && placed[1] === expected[1]

/** The board of an arrow from the origin to `tip`: two units beyond it on each side, as JSXGraph bounds it. */
export function frameArrow([x, y]: [number, number]): [number, number, number, number] {
  return [Math.min(0, x) - 2, Math.max(0, y) + 2, Math.max(0, x) + 2, Math.min(0, y) - 2]
}

/** The arrow from the origin to the point the student places. */
export const drawArrow = (tip: JXG.Point) => <Board.Arrow from={[0, 0]} to={tip} fixed />

/** The data of `VectorArrow`: the components of a vector, numbers. */
export const VectorArrowData = v.pipe(
  v.object({
    /** The components of the vector, such as `['-2', '5']`. */
    components: schemas.point,
  }),
  v.check(({ components }) => drawable(components), 'VectorArrow draws its vector: give numbers'),
)
