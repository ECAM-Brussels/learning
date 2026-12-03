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
  const res = await fetch(`${env.SYMAPI_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  if (!res.ok) {
    const detail = await res
      .json()
      .then((body) => (typeof body?.detail === 'string' ? body.detail : JSON.stringify(body)))
      .catch(() => res.statusText)
    throw new Error(`HTTP ${res.status}: ${detail}`)
  }
  return await res.json()
}, 'symapi')

function makeProxy<const P extends string>(prefix: P) {
  return new Proxy(noop as any, {
    get(_, attr: Folders<P>) {
      return makeProxy(`${prefix}/${attr}`)
    },
    apply(_, __, [body]: any) {
      return symapiRequest({ path: prefix, body: JSON.stringify(body) })
    },
  }) as ApiTree<P>
}

export default makeProxy('')
