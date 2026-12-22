import type { JSX } from '@solidjs/web'
import 'client-only'
import 'mathlive'
import type { MathfieldElement, MathfieldElementAttributes } from 'mathlive'
import { createEffect } from 'solid-js'
import { cn } from './classes'
import { fieldHandlers } from './fieldHandlers'

declare module '@solidjs/web' {
  namespace JSX {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- Only an interface merges into Solid's.
    interface IntrinsicElements {
      'math-field': HTMLAttributes<MathfieldElement> &
        Properties<MathfieldElement> &
        Partial<MathfieldElementAttributes>
    }
  }
}

export function MathField(
  props: Omit<JSX.HTMLAttributes<MathfieldElement>, 'value' | 'class'> &
    Partial<MathfieldElementAttributes> & { value: string; class?: string },
) {
  let field!: HTMLSpanElement
  let mathfield!: MathfieldElement
  createEffect(
    () => props.value,
    (value) => {
      if (mathfield.getValue() !== value) {
        try {
          mathfield.setValue(value)
        } catch {}
      }
    },
  )
  return (
    <span ref={field}>
      <math-field
        ref={mathfield}
        {...props}
        // Wide enough, empty, to be seen and clicked.
        class={cn('min-w-32', props.class)}
        value={props.value}
        placeholder={`\\text{${props.placeholder ?? ''}}`}
        {...fieldHandlers}
        onKeyDown={(event) => {
          if (event.key.startsWith('Arrow')) {
            event.stopPropagation()
          }
          if (event.key === 'Enter') {
            field.closest('form')?.requestSubmit()
          }
        }}
      />
    </span>
  )
}

export default MathField
