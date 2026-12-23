import { getRequestEvent, isServer, type JSX } from '@solidjs/web'
import { createContext, createSignal, isHydrating, onSettled, Show, useContext } from 'solid-js'
import { PageRecorder } from './Meta'

/**
 * Whether a `ClientOnly` marked `whenNear` waits for its place to come near the screen.
 * `Page` turns it on, so that a long page renders its exercises as the reader reaches them,
 * rather than all of them at once before it shows anything;
 * a `ClientOnly` that has rendered turns it off for what it holds, such as the steps of a sequence.
 */
export const RendersWhenNear = createContext(false)

/** Whether the exercises within may be rendered by the server, which `Page` allows for its first one. */
export const ServerRendered = createContext(false)

/** The exercise the server renders, by its id: per request on the server, for the hydration in the browser. */
const claims = new WeakMap<object, string>()
const browser = {}

/**
 * Whether the exercise `id` is the one the server renders, and the browser hydrates: the first that asks.
 * Its id rather than an order: while it waits for data, the server renders a page again, `Page` included.
 */
export function useServerRendered(id: string | undefined) {
  if (id === undefined || !useContext(ServerRendered) || useContext(PageRecorder)) return false
  if (!isServer && !isHydrating()) return false
  const key = isServer ? getRequestEvent() : browser
  if (!key) return false
  if (!claims.has(key)) claims.set(key, id)
  return claims.get(key) === id
}

/** How far beyond the screen, above and below, a `whenNear` part starts rendering. */
const NEAR = '100% 0px'

/**
 * Whether a part waits here for its place to come near the screen, as `whenNear` does:
 * inside a `Page`, in the browser, unless the address has a hash, which may link to it,
 * or the page's exercises are being listed (`PageRecorder`). Call it in a component's body.
 */
export function useWaitsUntilNear() {
  return (
    useContext(RendersWhenNear) &&
    !useContext(PageRecorder) &&
    !isServer &&
    typeof IntersectionObserver !== 'undefined' &&
    location.hash === ''
  )
}

/**
 * Calls `show` once, when `element` comes within a screen of the viewport, or before printing.
 * Returns what stops waiting.
 */
export function whenNear(element: Element, show: () => void) {
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) reach()
    },
    { rootMargin: NEAR },
  )
  const stop = () => {
    observer.disconnect()
    removeEventListener('beforeprint', reach)
  }
  const reach = () => {
    stop()
    show()
  }
  observer.observe(element)
  addEventListener('beforeprint', reach)
  return stop
}

/**
 * Renders its children in the browser only.
 * The server renders the fallback, and so does the browser while it hydrates that page,
 * so that both agree; the children replace it once the page has settled.
 * A page reached by a link, rendered in the browser alone, shows the children at once.
 * For a component in a module of its own, `clientOnly` from `@solidjs/web` also keeps its code off the server.
 *
 * With `whenNear`, inside a `Page`, the children wait until the fallback comes within a screen of the viewport.
 * They don't wait when the address has a hash, which may link to them,
 * before printing, or while the page's exercises are listed (`PageRecorder`).
 */
export function ClientOnly(props: {
  fallback?: JSX.Element
  children: JSX.Element
  whenNear?: boolean
  /** The id of the element the children render, given to the fallback of `whenNear`, so that links and tests find it. */
  id?: string | undefined
  /** Renders the children on the server too, which the browser then hydrates, as a page's first exercise (`useServerRendered`). */
  serverRendered?: boolean
}) {
  const [mounted, setMounted] = createSignal(
    props.serverRendered === true || (!isServer && !isHydrating()),
    { name: 'mounted' },
  )
  const waits = props.whenNear === true && props.serverRendered !== true && useWaitsUntilNear()
  const [near, setNear] = createSignal(!waits, { name: 'near' })
  // A plain variable: while the page hydrates, a ref's write to a signal isn't visible yet.
  let placeholder: HTMLDivElement | undefined
  onSettled(() => {
    setMounted(true)
    if (!waits || !placeholder) return
    return whenNear(placeholder, () => setNear(true))
  })
  return (
    <Show
      when={mounted() && near()}
      fallback={
        props.whenNear ? (
          <div ref={placeholder} id={props.id}>
            {props.fallback}
          </div>
        ) : (
          props.fallback
        )
      }
    >
      <RendersWhenNear value={false}>{props.children}</RendersWhenNear>
    </Show>
  )
}
