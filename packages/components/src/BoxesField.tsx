import 'client-only'
import 'mathlive'
import type { MathfieldElement } from 'mathlive'
import { createEffect } from 'solid-js'

/**
 * One math field where only named boxes can be edited, laid out by `latex`, such as a quantity's
 * magnitude and unit, or a vector's components.
 * Its value is its LaTeX with what the boxes hold, or `''` while they are all empty.
 */
export function BoxesField(props: {
  /** The boxes' ids, as `\placeholder[id]{…}` names them in `latex`. */
  boxes: readonly string[]
  /** The field's LaTeX, from what each box holds, by id. */
  latex: (values: Record<string, string>) => string
  value: string
  onInput?: (event: { currentTarget: { value: string } }) => void
  readonly?: boolean
  class?: string
  /** The input's name, as a form's fields have. */
  name?: string
}) {
  let field!: HTMLSpanElement
  let mathfield!: MathfieldElement
  const empty = () => props.latex({})
  const current = () => {
    const values = Object.fromEntries(props.boxes.map((id) => [id, mathfield.getPromptValue(id)]))
    return Object.values(values).some(Boolean) ? props.latex(values) : ''
  }
  // The field itself is read-only, so that only its boxes can be edited: these lock too, which
  // shows them as such.
  const lock = (readonly: boolean) => {
    for (const id of props.boxes) mathfield.setPromptState(id, undefined, readonly)
  }
  let shown = false
  createEffect(
    () => [props.value, props.readonly ?? false] as const,
    ([value, readonly]) => {
      if (!shown || current() !== value) mathfield.setValue(value || empty())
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
        // Students have no use for mathlive's menu: style.css hides its button.
        onMount={() => (mathfield.menuItems = [])}
        onKeyDown={(event) => {
          // Arrows move within the field, never to another slide.
          if (event.key.startsWith('Arrow')) event.stopPropagation()
          if (event.key === 'Enter') field.closest('form')?.requestSubmit()
        }}
      />
    </span>
  )
}
