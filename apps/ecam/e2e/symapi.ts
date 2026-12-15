import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import stringify from 'safe-stable-stringify'

/**
 * What SymAPI answers in the hydration test, where it doesn't run: errors that contain it are expected.
 * Short, so that it survives Chrome's preview of a logged object, which cuts its strings.
 */
export const symapiDown = 'SymAPI is down'

/** Printed by the server for a request the contract lacks: the scenarios fail on it (`site.ts`). */
export const unrecorded = 'SymAPI was never asked'

/** Shared with SymAPI's tests, which check that it still gives every recorded response. */
export const contractFile = new URL('../../symapi/tests/contracts/e2e.json', import.meta.url)
  .pathname

type Exchange = { path: string; body: unknown; status: number; response: unknown }
const key = (path: string, body: unknown) => `${path} ${stringify(body)}`

const readContract = () =>
  existsSync(contractFile) ? (JSON.parse(readFileSync(contractFile, 'utf8')) as Exchange[]) : []

/**
 * The SymAPI the test site asks.
 * - `down` answers every request with an error, as the hydration test expects: it visits every page.
 * - `contract` answers from `e2e.json`, as SymAPI would, so that the scenarios can drive formulas;
 *   with SYMAPI_RECORD set, it asks the SymAPI at SYMAPI_URL instead and adds its answers to the contract.
 */
export function serveSymapi(mode: 'down' | 'contract') {
  const upstream = process.env.SYMAPI_URL
  const recording = mode === 'contract' && !!process.env.SYMAPI_RECORD
  if (recording && !upstream) throw new Error('Recording needs SYMAPI_URL to reach SymAPI')
  const exchanges = new Map(readContract().map((e) => [key(e.path, e.body), e]))
  const recorded: Exchange[] = []

  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      if (mode === 'down') return Response.json({ detail: symapiDown }, { status: 503 })
      const path = new URL(request.url).pathname
      const body: unknown = await request.json()
      let exchange = exchanges.get(key(path, body))
      if (!exchange && recording) {
        const res = await fetch(`${upstream!}${path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        exchange = { path, body, status: res.status, response: await res.json() }
        exchanges.set(key(path, body), exchange)
        recorded.push(exchange)
      }
      if (!exchange) {
        const message = `${unrecorded} ${key(path, body)}: record it with \`bun run test:record\` in apps/ecam, with SymAPI running`
        console.log(message)
        return Response.json({ detail: message }, { status: 503 })
      }
      return Response.json(exchange.response, { status: exchange.status })
    },
  })

  return {
    url: server.url.origin,
    /** Stops it, adding what it recorded to the contract, which a recording run emptied first (`setup.ts`). */
    async stop() {
      await server.stop()
      if (recorded.length === 0) return
      const all = new Map(readContract().map((e) => [key(e.path, e.body), e]))
      for (const exchange of recorded) all.set(key(exchange.path, exchange.body), exchange)
      const sorted = [...all.entries()].sort(([a], [b]) => a.localeCompare(b))
      writeFileSync(
        contractFile,
        JSON.stringify(
          sorted.map(([, e]) => e),
          null,
          2,
        ) + '\n',
      )
    },
  }
}
