import 'client-only'
import type { MathfieldElement } from 'mathlive'

/**
 * What every math field of the site does: it opens the virtual keyboard when focused, on any screen,
 * since no button opens it (`style.css` hides it), and it has no menu, whose button is hidden too.
 */
export const fieldHandlers = {
  onMount: (event: Event) => {
    const field = event.currentTarget as MathfieldElement
    field.menuItems = []
    // The site has none of mathlive's sounds: it would ask for one at each key that does nothing, and log that it failed.
    ;(field.constructor as typeof MathfieldElement).soundsDirectory = null
  },
  onFocusIn: (event: FocusEvent) => {
    const field = event.currentTarget as MathfieldElement
    // After the focus, as mathlive does on touch screens: showing the keyboard blurs and refocuses
    // the field, which during a click leaves nothing focused.
    setTimeout(() => {
      if (field.hasFocus() && field.hasEditableContent) window.mathVirtualKeyboard.show()
    })
  },
}
