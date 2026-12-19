import { afterEach } from 'bun:test'
import { OBSERVE } from 'solid-js'

/**
 * Fails a test during which Solid reports a mistake, such as a prop read where it isn't tracked.
 * Only Solid's development build reports any: `bun run test:diagnostics` loads it, `bun run test` doesn't.
 */

const problems = new Set<string>()

OBSERVE?.diagnostics.subscribe((event) => {
  if (event.severity === 'info') return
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
