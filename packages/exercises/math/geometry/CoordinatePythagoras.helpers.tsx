import { schemas, type Expression, type Vector } from '@learning/core'
import * as v from 'valibot'
import { makeDistanceMistakes, scaffoldingEntries, scaffoldingIssue, withFigure } from './distance'

/** The data of `CoordinatePythagoras`: two points, not on a parallel to an axis, and the scaffolding. */
export const CoordinatePythagorasData = v.pipe(
  v.object({
    /** The coordinates of `A`, such as `['1', '-2']`. */
    A: schemas.point,
    /** The coordinates of `B`. */
    B: schemas.point,
    ...scaffoldingEntries,
  }),
  v.transform((data) => withFigure(data, [data.A, data.B])),
  v.rawCheck(({ dataset, addIssue }) => {
    const message =
      dataset.typed && scaffoldingIssue(dataset.value, [dataset.value.A, dataset.value.B])
    if (message) addIssue({ message })
  }),
  v.check(
    ({ A, B }) => A.N().every((a, i) => a !== B.N()[i]),
    'A and B on a parallel to an axis make no triangle: change a coordinate',
  ),
)

export const distanceMistakes = makeDistanceMistakes(
  ({ A, B }: { A: Vector; B: Vector }) => [A, B] as const,
  ({ attempt }: { attempt: Expression<'output'> }) => attempt,
)
