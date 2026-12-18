import { afterEach } from 'bun:test'
import { OBSERVE, type DiagnosticEvent } from 'solid-js'

/**
 * Fails a test during which Solid reports a mistake, such as a prop read where it isn't tracked.
 * Only Solid's development build reports any: `bun run test:diagnostics` loads it, `bun run test` doesn't.
 */

/**
 * A test renders a step on its own, without the `Loading` that every page has around it:
 * the hydration test checks this one on the pages themselves.
 */
const fromTestRoot = (event: DiagnosticEvent) => event.code === 'ASYNC_OUTSIDE_LOADING_BOUNDARY'

const problems = new Set<string>()

OBSERVE?.diagnostics.subscribe((event) => {
  if (event.severity === 'info' || fromTestRoot(event)) return
  const calls = (new Error().stack ?? '')
    .split('\n')
    .slice(1)
    .filter((line) => !/node_modules|diagnostics\.testing|native/.test(line))
    .slice(0, 3)
  problems.add(
    [
      event.message,
      event.ownerPath && `  in ${event.ownerPath.slice(-4).join(' › ')}`,
      event.loc && `  at ${event.loc}`,
      ...calls,
    ]
      .filter(Boolean)
      .join('\n'),
  )
})

afterEach(() => {
  if (problems.size === 0) return
  const found = [...problems].join('\n')
  problems.clear()
  throw new Error(`Solid reported:\n${found}`)
})
