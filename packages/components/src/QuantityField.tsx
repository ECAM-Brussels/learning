import 'client-only'
import { BoxesField } from './BoxesField'

/** The LaTeX of a quantity field: its magnitude and its unit, each in a box the student fills in. */
export const quantityFieldLatex = (magnitude = '', unit = '') =>
  `\\placeholder[magnitude]{${magnitude}}\\,\\placeholder[unit]{${unit}}`

/**
 * A field for a physical quantity: one math field with two boxes, for its magnitude and its unit.
 * Its value is its LaTeX with both boxes, which `quantity(…)` reads, or `''` while both are empty.
 */
export function QuantityField(props: {
  value: string
  onInput?: (event: { currentTarget: { value: string } }) => void
  readonly?: boolean
  class?: string
  /** The input's name, as a form's fields have. */
  name?: string
}) {
  return (
    <BoxesField
      {...props}
      boxes={['magnitude', 'unit']}
      latex={(values) => quantityFieldLatex(values.magnitude, values.unit)}
    />
  )
}

export default QuantityField
