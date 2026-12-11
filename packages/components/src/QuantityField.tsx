import 'client-only'
import 'mathlive'
import type { MathfieldElement } from 'mathlive'
import { createEffect } from 'solid-js'

const prompts = ['magnitude', 'unit'] as const

/** The LaTeX of a quantity field: its magnitude and its unit, each in a box the student fills in. */
export const quantityFieldLatex = (magnitude = '', unit = '') =>
  `\\placeholder[magnitude]{${magnitude}}\\,\\placeholder[unit]{${unit}}`

/**
 * A field for a physical quantity: one math field with two boxes, for its magnitude and its unit.
 * Its value is its LaTeX with both boxes, which `expr(…, 'quantity')` reads, or `''` while both are empty.
 */
export function QuantityField(props: {
  value: string
  onInput?: (event: { currentTarget: { value: string } }) => void
  readonly?: boolean
  class?: string
  /** The input's name, as a form's fields have. */
  name?: string
}) {
  let field!: HTMLSpanElement
  let mathfield!: MathfieldElement
  const current = () => {
    const [magnitude, unit] = prompts.map((id) => mathfield.getPromptValue(id))
    return magnitude || unit ? quantityFieldLatex(magnitude, unit) : ''
  }
  // The field itself is read-only, so that only its boxes can be edited: these lock too, which
  // shows them as such.
  const lock = (readonly: boolean) => {
    for (const id of prompts) mathfield.setPromptState(id, undefined, readonly)
  }
  let shown = false
  createEffect(
    () => [props.value, props.readonly ?? false] as const,
    ([value, readonly]) => {
      if (!shown || current() !== value) mathfield.setValue(value || quantityFieldLatex())
      shown = true
      lock(readonly)
    },
  )
  return (
    <span ref={field}>
      <math-field
        ref={mathfield}
        class={props.class}
        name={props.name}
        read-only
        // mathlive's locked boxes still take typed characters (0.109): only a disabled field is
        // safe from edits. It would grey the answer out, which stays legible instead.
        disabled={props.readonly ?? false}
        style={{ opacity: 1 }}
        onInput={() => props.onInput?.({ currentTarget: { value: current() } })}
        onKeyDown={(event) => {
          // Arrows move within the field, never to another slide.
          if (event.key.startsWith('Arrow')) event.stopPropagation()
          if (event.key === 'Enter') field.closest('form')?.requestSubmit()
        }}
      />
    </span>
  )
}

export default QuantityField
