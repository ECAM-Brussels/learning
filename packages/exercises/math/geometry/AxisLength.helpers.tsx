import { schemas, type Vector } from '@learning/core'
import * as v from 'valibot'

/** The names of the coordinate that changes along a segment parallel to an axis. */
export const axes = [
  { index: 0, coordinates: 'abscisses', name: "l'axe des abscisses", letter: 'x' },
  { index: 1, coordinates: 'ordonnées', name: "l'axe des ordonnées", letter: 'y' },
] as const

/** The indices of the coordinates in which two points differ. */
const findDiffering = (P: Vector, Q: Vector) => {
  const [p, q] = [P.N(), Q.N()]
  return [0, 1].filter((i) => p[i] !== q[i])
}

/** The axis that a segment parallel to an axis runs along: the coordinate that changes. */
export const findAxis = (P: Vector, Q: Vector) => axes[findDiffering(P, Q)[0] as 0 | 1]

/** Where `P` is on `axis`: its coordinate along it. */
export const coordinate = (P: Vector, axis: (typeof axes)[number]) => P.components[axis.index]!

/** The data of `AxisLength`: the names of two points, such as `AC`, and their coordinates, on a parallel to an axis. */
export const AxisLengthData = v.pipe(
  v.object({
    /** The names of the two points, `AC`. */
    names: v.pipe(v.string(), v.regex(/^[A-Z]{2}$/, 'Name the two points, such as AC')),
    /** The coordinates of the first point. */
    P: schemas.point,
    /** The coordinates of the second. */
    Q: schemas.point,
  }),
  v.check(
    ({ P, Q }) => findDiffering(P, Q).length === 1,
    'The two points of AxisLength are on a parallel to an axis',
  ),
)
