import { dynamic, type JSX } from '@solidjs/web'
import { Show } from 'solid-js'

/**
 * Text, or JSX written as a component (`() => <p>…</p>`), such as a statement a page gives a step.
 * A component creates its JSX where the step shows it, and again wherever it shows it:
 * JSX given as such would be created by whatever reads it, once on the server and once in the browser.
 */
export type Content = string | (() => JSX.Element)

/** Shows `of`, text or a component. */
export function Content(props: { of: Content | null | undefined }) {
  const Component = dynamic(() => (typeof props.of === 'function' ? props.of : undefined))
  return (
    <Show when={typeof props.of === 'function'} fallback={props.of as string | null | undefined}>
      <Component />
    </Show>
  )
}
