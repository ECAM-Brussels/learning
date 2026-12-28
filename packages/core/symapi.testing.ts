import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Sets what the root `.env` sets and the environment doesn't, such as SYMAPI_URL,
 * for tests run in a package with `bun test`, which reads only the `.env` of its own folder.
 * By hand: `process.loadEnvFile` is missing from Bun.
 */
export function loadRootEnv() {
  const file = resolve(import.meta.dir, '../../.env')
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const match = /^([A-Z_][A-Z0-9_]*)\s*=(.*)$/.exec(line.trim())
    if (!match) continue
    const [, name, value] = match as unknown as [string, string, string]
    process.env[name] ??= value.trim().replace(/^(['"])(.*)\1$/, '$2')
  }
}

const requests: { path: string; body: unknown }[] = []

let inFlight = 0

/**
 * Resolves once no request to SymAPI is pending, and none started meanwhile:
 * a test that waits for it makes the same requests however fast SymAPI answers,
 * rather than ending before the last ones.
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
 * Asks SymAPI, again after a broken connection: SymAPI restarts when its code changes, dropping requests.
 */
async function ask(url: string, init: RequestInit | undefined, fetch: typeof globalThis.fetch) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, init)
    } catch (error) {
      if (attempt === 5) {
        throw new Error(
          `SymAPI does not answer at ${url}: tests ask the SymAPI at SYMAPI_URL (the root .env). ` +
            'It runs in the dev container, or start it with `bun run dev` in apps/symapi.',
          { cause: error },
        )
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
    }
  }
}

/**
 * Sends tests' requests to the SymAPI at SYMAPI_URL, the same commit's in CI,
 * counting those in flight for `symapiIdle` and keeping them for `takeSymapiRequests`.
 */
export function watchSymapi() {
  const origin = process.env.SYMAPI_URL
  if (!origin) throw new Error('Tests ask the SymAPI at SYMAPI_URL: set it, as the root .env does')
  const realFetch = globalThis.fetch
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    if (!url.startsWith(origin)) return realFetch(input, init)
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    requests.push({ path: url.slice(origin.length), body })
    inFlight++
    try {
      return await ask(url, init, realFetch)
    } finally {
      inFlight--
    }
  }) as typeof fetch
}
