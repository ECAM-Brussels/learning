import { query } from '@solidjs/router'
import { noop } from 'es-toolkit'
import type { env as serverEnv } from 'virtual:solid-env/server'
import type { paths } from './symapi.d'

const env = process.env as unknown as typeof serverEnv

type Folders<Prefix extends string> = keyof paths extends infer K
  ? K extends `${Prefix}/${infer First}/${string}`
    ? First
    : K extends `${Prefix}/${infer First}`
      ? First
      : never
  : never

type Fetch<Path extends keyof paths> = paths[Path] extends { post: infer Post }
  ? Post extends {
      requestBody?: { content: { 'application/json': infer Req } }
      responses: infer Res
    }
    ? (
        ...params: Req extends undefined ? [] : [Req]
      ) => Promise<Res extends { 200?: { content: { 'application/json': infer R } } } ? R : unknown>
    : never
  : never

type ApiTree<P extends string> = {
  [K in Folders<P>]: Folders<`${P}/${K}`> extends never
    ? `${P}/${K}` extends keyof paths
      ? Fetch<`${P}/${K}`>
      : never
    : ApiTree<`${P}/${K}`>
}

const symapiRequest = query(async ({ path, body }: { path: string; body: string }) => {
  'use server'
  const post = () =>
    fetch(`${env.SYMAPI_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
  // SymAPI closes a connection idle for 5 seconds (uvicorn's keep-alive), which fetch may reuse at that very moment:
  // the request is a computation, so asking again is safe.
  const res = await post().catch((error: unknown) => {
    if ((error as { code?: unknown } | null)?.code !== 'ECONNRESET') throw error
    return post()
  })
  if (!res.ok) {
    const detail = await res
      .json()
      .then((body: unknown) =>
        typeof body === 'object' &&
        body !== null &&
        'detail' in body &&
        typeof body.detail === 'string'
          ? body.detail
          : JSON.stringify(body),
      )
      .catch(() => res.statusText)
    throw new Error(`HTTP ${res.status}: ${detail}`)
  }
  // Typed by the paths of the generated types, through the proxy below.
  return (await res.json()) as unknown
}, 'symapi')

function makeProxy<const P extends string>(prefix: P) {
  return new Proxy(noop, {
    get(_, attr: string) {
      return makeProxy(`${prefix}/${attr}`)
    },
    apply(_, __, [body]: unknown[]) {
      return symapiRequest({ path: prefix, body: JSON.stringify(body) })
    },
  }) as unknown as ApiTree<P>
}

export default makeProxy('')
