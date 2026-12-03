import 'mathlive'
import type { MathfieldElement } from 'mathlive'
import { createEffect, untrack } from 'solid-js'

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
}) {
  let field!: HTMLSpanElement
  let mathfield!: MathfieldElement
  const current = () => {
    const [magnitude, unit] = prompts.map((id) => mathfield.getPromptValue(id))
    return magnitude || unit ? quantityFieldLatex(magnitude, unit) : ''
  }
  // The field itself is read-only, so that only its boxes can be edited: these lock too.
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
        ref={(element: MathfieldElement) => {
          mathfield = element
          // Out of the document, as while a step loads, mathlive drops prompt states but keeps the
          // value, and creates the boxes once mounted: lock them then.
          element.addEventListener('mount', () => lock(untrack(() => props.readonly) ?? false))
        }}
        class={props.class}
        read-only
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
