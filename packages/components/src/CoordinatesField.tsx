import 'client-only'
import 'mathlive'
import type { MathfieldElement } from 'mathlive'
import { createEffect } from 'solid-js'

const prompts = ['x', 'y'] as const

/** The LaTeX of a point's coordinates, `C(x ; y)`, each coordinate in a box the student fills in. */
export const coordinatesFieldLatex = (name: string, x = '', y = '') =>
  `${name}\\left(\\placeholder[x]{${x}}\\,;\\,\\placeholder[y]{${y}}\\right)`

/** A coordinate typed in a box, rounded to a whole unit, or `undefined` if it is no number. */
function parseCoordinate(latex: string) {
  const text = latex.replace('{,}', '.').replace(',', '.').trim()
  const n = Number(text)
  return text === '' || !Number.isFinite(n) ? undefined : Math.round(n)
}

/**
 * The coordinates of a point in one math field, `C(x ; y)`, only its two boxes editable:
 * `onInput` gives each coordinate, rounded to a whole unit, `undefined` while its box holds no number.
 * It shows `value`, without resetting a box that already holds it, as `3.0` for `3`.
 */
export default function CoordinatesField(props: {
  name: string
  value?: [number, number]
  onInput?: (coordinates: [number | undefined, number | undefined]) => void
  readonly?: boolean
}) {
  let field!: HTMLSpanElement
  let mathfield!: MathfieldElement
  const typed = () => prompts.map((id) => mathfield.getPromptValue(id)) as [string, string]
  let shown = false
  createEffect(
    () => [props.value?.[0], props.value?.[1], props.readonly ?? false] as const,
    ([x, y, readonly]) => {
      const text = (n: number | undefined) => (n === undefined ? '' : String(n))
      if (!shown) mathfield.setValue(coordinatesFieldLatex(props.name, text(x), text(y)))
      // Box by box, so that filling one leaves the other as the student is typing it.
      else;
      ;[x, y].forEach((n, i) => {
        if (parseCoordinate(typed()[i]!) !== n) mathfield.setPromptValue(prompts[i]!, text(n), {})
      })
      shown = true
      // The field itself is read-only, so that only its boxes can be edited: these lock too.
      for (const id of prompts) mathfield.setPromptState(id, undefined, readonly)
    },
  )
  return (
    <span ref={field}>
      <math-field
        ref={mathfield}
        aria-label={`Coordonnées de ${props.name}`}
        read-only
        // mathlive's locked boxes still take typed characters (0.109): only a disabled field is safe from edits.
        disabled={props.readonly ?? false}
        style={{ opacity: 1 }}
        onInput={() => props.onInput?.([parseCoordinate(typed()[0]), parseCoordinate(typed()[1])])}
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
