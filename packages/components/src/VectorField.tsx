import 'client-only'
import { range } from 'es-toolkit'
import { BoxesField } from './BoxesField'
import { useMathNotation } from './MathNotation'

/**
 * The LaTeX of a vector field: a column with a box for each component, `x1`, `x2`…,
 * between the delimiters the course writes vectors with.
 */
export const vectorFieldLatex = (
  components: readonly string[],
  delimiters: 'brackets' | 'parentheses' = 'brackets',
) => {
  const environment = delimiters === 'parentheses' ? 'pmatrix' : 'bmatrix'
  const boxes = components.map((c, i) => `\\placeholder[x${i + 1}]{${c}}`)
  return `\\begin{${environment}}${boxes.join('\\\\')}\\end{${environment}}`
}

/**
 * A field for a vector of `dimension` components: one math field, a column with a box for each.
 * Its value is its LaTeX with every box, which the inputs `'vector2'` and `'vector3'` read,
 * or `''` while they are all empty.
 */
export function VectorField(props: {
  dimension: number
  value: string
  onInput?: (event: { currentTarget: { value: string } }) => void
  readonly?: boolean
  class?: string
  /** The input's name, as a form's fields have. */
  name?: string
}) {
  const notation = useMathNotation()
  const boxes = () => range(props.dimension).map((i) => `x${i + 1}`)
  return (
    <BoxesField
      value={props.value}
      onInput={props.onInput}
      readonly={props.readonly}
      class={props.class}
      name={props.name}
      boxes={boxes()}
      latex={(values) =>
        vectorFieldLatex(
          boxes().map((id) => values[id] ?? ''),
          notation().matrixDelimiters,
        )
      }
    />
  )
}

export default VectorField
