import { mock } from 'bun:test'

type Output = {
  status: 'loading' | 'importing' | 'executing' | 'done'
  result?: string
  stdout?: string
  error?: string
  format?: 'text' | 'latex' | 'image'
  controls?: Record<string, unknown>[]
}

/**
 * Stands in for Pyodide and the JavaScript iframes: `run` reports loading, then yields what `outputs` has for the code.
 * Runs of either language are recorded in `runs`, with their options.
 */
export const repl = {
  runs: [] as { code: string; options?: Record<string, unknown> }[],
  outputs: {} as Record<string, Omit<Output, 'status'>>,
  /** Resolves the pending runs; until then they stay at `loading`. */
  release: () => {},
  reset() {
    repl.runs = []
    repl.outputs = {}
    gate = Promise.withResolvers()
    repl.release = gate.resolve
  },
}
let gate: PromiseWithResolvers<void> = Promise.withResolvers()
repl.reset()

async function* run(code: string, options?: Record<string, unknown>): AsyncGenerator<Output> {
  repl.runs.push({ code, options })
  yield { status: 'loading' }
  await gate.promise
  yield { status: 'done', ...(repl.outputs[code] ?? { result: '' }) }
}

await mock.module('@learning/repl', () => ({
  python: { run },
  javascript: { run },
  controlKey: (control: { group: number; name: string }) => `${control.group}.${control.name}`,
}))
