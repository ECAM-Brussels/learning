import type { JSX } from '@solidjs/web'
import { createEffect, Errored, Loading } from 'solid-js'

/** What replaces content that threw: the error, also logged to the console. */
export function ErrorFallback(props: { error: unknown }) {
  createEffect(
    () => props.error,
    (error) => console.error(error),
  )
  return (
    <details open>
      <summary>Erreur</summary>
      {String(props.error)}
      <pre>{JSON.stringify(props.error, null, 2)}</pre>
    </details>
  )
}

export function Boundary(props: { children: JSX.Element; fallback?: JSX.Element; on?: unknown }) {
  return (
    <Errored fallback={(err) => <ErrorFallback error={err()} />}>
      <Loading on={props.on} fallback={props.fallback}>
        {props.children}
      </Loading>
    </Errored>
  )
}
