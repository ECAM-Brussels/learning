/** Where a dragged point is on the grid: while dragging, JSXGraph reports it before snapping it. */
export const gridPosition = (P: { X(): number; Y(): number }): [number, number] => [
  Math.round(P.X()),
  Math.round(P.Y()),
]

/**
 * Moves a point of a step's answer in place, as `ctx.state.set` gives it:
 * only what reads a coordinate that changed runs again, not everything that reads the answer.
 */
export function moveInPlace(point: [number, number], to: [number, number]) {
  to.forEach((coordinate, axis) => {
    if (point[axis] !== coordinate) point[axis] = coordinate
  })
  return point
}
