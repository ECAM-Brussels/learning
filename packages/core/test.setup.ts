import { mock } from 'bun:test'
import '../components/test.setup'
import { loadRootEnv, watchSymapi } from './symapi.testing'

loadRootEnv()
watchSymapi()

/**
 * Minimal `@solidjs/router` fake.
 *
 * `query` keeps the wrapped function callable outside a router, but reads a shared
 * version signal so `revalidate` re-runs any memo that fetched through it,
 * mirroring how the real router refreshes cached queries after an action.
 */
await mock.module('@solidjs/router', async () => {
  const { createSignal, getObserver } = await import('solid-js')
  const [version, setVersion] = createSignal(0, { name: 'router-version' })
  return {
    query: <A extends unknown[], R>(fn: (...args: A) => R, name: string) =>
      Object.assign(
        (...args: A) => {
          // Server functions call queries too, outside any tracking scope: only tracked calls need the version.
          if (getObserver()) version()
          return fn(...args)
        },
        {
          key: name,
          keyFor: (...args: unknown[]) => name + JSON.stringify(args),
        },
      ),
    revalidate: () => setVersion((v) => v + 1),
    useLocation: () => ({
      pathname: 'location' in globalThis ? globalThis.location.pathname : '/',
    }),
    formAction: <F>(fn: F) => fn,
  }
})
