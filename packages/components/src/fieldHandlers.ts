import 'client-only'
import type { MathfieldElement } from 'mathlive'
import { KEYBOARD_OPEN, ROOM_BELOW_FIELD } from './keyboardOpen'

/** Scrolls the field above the keyboard, which would cover it. */
function showAboveKeyboard(field: MathfieldElement) {
  if (!field.hasFocus() || !window.mathVirtualKeyboard.visible) return
  const event = new CustomEvent(KEYBOARD_OPEN, { bubbles: true, cancelable: true })
  if (!field.dispatchEvent(event)) return
  field.style.scrollMarginBottom = `${window.mathVirtualKeyboard.boundingRect.height + ROOM_BELOW_FIELD}px`
  field.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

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
      if (!field.hasFocus() || !field.hasEditableContent) return
      window.mathVirtualKeyboard.show()
      // Once the keyboard has slid in, in 0.28 s, and the page has made room for it below its content.
      setTimeout(() => showAboveKeyboard(field), 350)
    })
  },
  onPointerUp: (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return
    const field = event.currentTarget as MathfieldElement
    const { position, selectionIsCollapsed } = field
    // After mathlive's own listener, on the window: as the finger lifts, it moves the caret out of the box
    // the finger pressed (0.109 to 0.112), where the keyboard's keys then do nothing.
    setTimeout(() => {
      if (selectionIsCollapsed && field.position !== position) field.position = position
    })
  },
}
