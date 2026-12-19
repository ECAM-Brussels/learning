import type { JSX } from '@solidjs/web'
import { createContext, omit } from 'solid-js'
import { Boundary } from './Boundary'

export const FormState = createContext<() => { readOnly?: boolean }>(() => ({
  readOnly: false,
}))

export function Form(props: JSX.IntrinsicElements['form'] & { readOnly?: boolean }) {
  const attrs = omit(props, 'children', 'class')
  return (
    <Boundary>
      <form {...attrs}>
        {/* A fieldset is by default as wide as its content, which would widen the page on a phone. */}
        <fieldset class={['min-w-0', props.class]} disabled={props.readOnly}>
          <FormState value={() => ({ readOnly: props.readOnly })}>{props.children}</FormState>
        </fieldset>
      </form>
    </Boundary>
  )
}
