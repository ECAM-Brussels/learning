import 'client-only'
import type { MathfieldElement } from 'mathlive'

/** Scrolls to what the keyboard would cover of the field, in the page and, in a frame, in the page around it. */
function showAboveKeyboard(field: MathfieldElement) {
  if (!field.hasFocus() || !window.mathVirtualKeyboard.visible) return
  field.style.scrollMarginBottom = `${window.mathVirtualKeyboard.boundingRect.height + 16}px`
  field.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

/**
 * What every math field of the site does: it opens the virtual keyboard when focused, on any screen,
 * since no button opens it (`style.css` hides it), and it has no menu, whose button is hidden too.
 */
export const fieldHandlers = {
  onMount: (event: Event) => {
    ;(event.currentTarget as MathfieldElement).menuItems = []
  },
  onFocusIn: (event: FocusEvent) => {
    const field = event.currentTarget as MathfieldElement
    // After the focus, as mathlive does on touch screens: showing the keyboard blurs and refocuses
    // the field, which during a click leaves nothing focused.
    setTimeout(() => {
      if (!field.hasFocus() || !field.hasEditableContent) return
      window.mathVirtualKeyboard.show()
      // Once the keyboard has slid in, in 0.28 s, and the page has made room for it below its content.
      setTimeout(() => showAboveKeyboard(field), 350)
    })
  },
}
