import { isServer, type JSX } from '@solidjs/web'
import { createSignal, isHydrating, onSettled, Show } from 'solid-js'

/**
 * Renders its children in the browser only.
 * The server renders the fallback, and so does the browser while it hydrates that page,
 * so that both agree; the children replace it once the page has settled.
 * A page reached by a link, rendered in the browser alone, shows the children at once.
 * For a component in a module of its own, `clientOnly` from `@solidjs/web` also keeps its code off the server.
 */
export function ClientOnly(props: { fallback?: JSX.Element; children: JSX.Element }) {
  const [mounted, setMounted] = createSignal(!isServer && !isHydrating(), { name: 'mounted' })
  onSettled(() => {
    setMounted(true)
  })
  return (
    <Show when={mounted()} fallback={props.fallback}>
      {props.children}
    </Show>
  )
}
