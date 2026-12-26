import { schemas, type Expression, type Vector } from '@learning/core'
import * as v from 'valibot'
import { distanceMistakes, scaffoldingEntries, scaffoldingIssue, withFigure } from './distance'

/** The data of `VectorNorm`: the vector, by its `components` or as the vector from `A` to `B`, and the scaffolding. */
export const VectorNormData = v.pipe(
  v.object({
    /** The components of the vector, such as `['3', '4']`. */
    components: v.optional(schemas.point),
    /** The coordinates of `A`, for the vector from `A` to `B`. */
    A: v.optional(schemas.point),
    /** The coordinates of `B`. */
    B: v.optional(schemas.point),
    ...scaffoldingEntries,
  }),
  v.check(
    (data) => (data.components ? !data.A && !data.B : !!data.A && !!data.B),
    'Give the components of the vector, or the points A and B',
  ),
  v.transform((data) => withFigure(data, [data.components, data.A, data.B])),
  v.rawCheck(({ dataset, addIssue }) => {
    const { components, A, B } = dataset.typed ? dataset.value : {}
    const message = dataset.typed && scaffoldingIssue(dataset.value, [components, A, B])
    if (message) addIssue({ message })
  }),
)

export const distance = distanceMistakes(
  ({ from, to }: { from: Vector; to: Vector; name: string }) => [from, to] as const,
  ({ attempt }: { attempt: Expression<'output'> }) => attempt,
  { name: ({ name }) => `\\|${name}\\|`, quantity: 'Une norme' },
)

/** Whether the vector is given by its components, whose mistakes differ from those of a distance between points. */
export const byPoints = ({ components }: { components?: Vector }) => components === undefined

/** The norms a student finds who adds the components, or their absolute values, rather than their squares. */
export const addComponents = (components: Vector) => {
  const [a, b] = components.components
  return [a!.abs().add(b!.abs()), a!.add(b!)]
}
