import '@learning/step/bun'
import { mock, setDefaultTimeout } from 'bun:test'
import '../components/test.setup'
import { loadRootEnv, watchSymapi } from './symapi.testing'

loadRootEnv()
watchSymapi()
// Bun's 5 seconds fit no conversation nor feedback's example:
// each turn renders steps and may wait for SymAPI several times, slower on CI's runners.
// Bun applies this to the first file of a run only: the packages' scripts give `--timeout` for the others.
setDefaultTimeout(30_000)

/**
 * Minimal `@solidjs/router` fake.
 *
 * `query` keeps the wrapped function callable outside a router, but reads a version signal of its own
 * so that `revalidate` re-runs any memo that fetched through it, as the real router refreshes cached queries:
 * only those whose key starts with one of the keys given, or all of them without keys.
 */
await mock.module('@solidjs/router', async () => {
  const { createSignal, getObserver } = await import('solid-js')
  const versions = new Map<string, (bump: (v: number) => number) => void>()
  return {
    query: <A extends unknown[], R>(fn: (...args: A) => R, name: string) => {
      const [version, setVersion] = createSignal(0, { name: `router-version-${name}` })
      versions.set(name, setVersion)
      return Object.assign(
        (...args: A) => {
          // Server functions call queries too, outside any tracking scope: only tracked calls need the version.
          if (getObserver()) version()
          return fn(...args)
        },
        {
          key: name,
          keyFor: (...args: unknown[]) => name + JSON.stringify(args),
        },
      )
    },
    revalidate: (keys?: string | (string | undefined)[]) => {
      const given = keys === undefined ? undefined : [keys].flat()
      // A key with arguments refreshes the query whatever its arguments: a fake needn't tell them apart.
      for (const [name, setVersion] of versions)
        if (!given || given.some((key) => key?.startsWith(name))) setVersion((v) => v + 1)
    },
    useLocation: () => ({
      pathname: 'location' in globalThis ? globalThis.location.pathname : '/',
    }),
    formAction: <F>(fn: F) => fn,
  }
})
