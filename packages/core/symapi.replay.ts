import { afterAll } from 'bun:test'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import stringify from 'safe-stable-stringify'

export type Exchange = { path: string; body: unknown; status: number; response: unknown }

/**
 * The package whose tests run, such as `core` or `exercises`: each records its own contract,
 * so that recording one package keeps the requests of the others.
 */
const suite = basename(process.cwd())

/** Shared with SymAPI's tests, which check that it still gives every recorded response. */
export const contractFile = resolve(
  import.meta.dir,
  `../../apps/symapi/tests/contracts/${suite}.json`,
)

const origin = 'http://symapi.test'
const key = (path: string, body: unknown) => `${path} ${stringify(body)}`
const requests: { path: string; body: unknown }[] = []

let inFlight = 0

/**
 * Resolves once no request to SymAPI is pending, and none started meanwhile:
 * a test that waits for it makes the same requests whether SymAPI answers fast, from the contract,
 * or slowly, while recording, rather than ending before the last ones.
 */
export async function symapiIdle() {
  do await new Promise((resolve) => setTimeout(resolve, 10))
  while (inFlight > 0)
}

/** Requests made to SymAPI since the last call. */
export function takeSymapiRequests() {
  return requests.splice(0)
}

/**
 * Answers requests to SymAPI from the contract, so that tests don't need it running.
 * With SYMAPI_RECORD set, forwards them to the SymAPI at SYMAPI_URL instead,
 * and replaces the contract with the exchanges of this run.
 */
export function replaySymapi() {
  const recording = !!process.env.SYMAPI_RECORD
  const upstream = process.env.SYMAPI_URL
  if (recording && !upstream) throw new Error('Recording needs SYMAPI_URL to reach SymAPI')
  process.env.SYMAPI_URL = origin

  const contract =
    recording || !existsSync(contractFile)
      ? []
      : (JSON.parse(readFileSync(contractFile, 'utf8')) as Exchange[])
  const exchanges = new Map(contract.map((e) => [key(e.path, e.body), e]))
  const realFetch = globalThis.fetch
  let failed = false

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    if (!url.startsWith(origin)) return realFetch(input, init)
    const path = url.slice(origin.length)
    if (typeof init?.body !== 'string') throw new Error(`SymAPI requests send JSON text: ${path}`)
    const body: unknown = JSON.parse(init.body)
    requests.push({ path, body })
    inFlight++
    try {
      return await answer(path, body, init)
    } finally {
      inFlight--
    }
  }) as typeof fetch

  const answer = async (path: string, body: unknown, init: RequestInit) => {
    let exchange = exchanges.get(key(path, body))
    if (!exchange) {
      if (!recording) {
        throw new Error(
          `SymAPI was never asked ${key(path, body)}: ` +
            `record it with \`bun run test:record\` in packages/${suite}, with SymAPI running`,
        )
      }
      try {
        const res = await realFetch(`${upstream!}${path}`, init)
        exchange = { path, body, status: res.status, response: await res.json() }
      } catch (error) {
        failed = true
        throw error
      }
      exchanges.set(key(path, body), exchange)
    }
    return Response.json(exchange.response, { status: exchange.status })
  }

  if (recording) {
    afterAll(() => {
      if (failed) {
        console.error(`SymAPI did not answer every request: ${suite}.json was left as it was`)
        return
      }
      const sorted = [...exchanges.entries()].sort(([a], [b]) => a.localeCompare(b))
      const contract = sorted.map(([, exchange]) => exchange)
      writeFileSync(contractFile, JSON.stringify(contract, null, 2) + '\n')
    })
  }
}
