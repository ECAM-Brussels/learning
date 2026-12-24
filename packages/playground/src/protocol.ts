import type { FunctionBody } from './module'

/** A request to the site's server functions, which the frame hands the page around it to send. */
export type ServerCall = {
  url: string
  method: string
  headers: [string, string][]
  body?: ArrayBuffer
}
export type ServerAnswer = { status: number; headers: [string, string][]; body: ArrayBuffer }

/** What the page around the frame sends it, through the port the frame gives it. */
export type ToFrame =
  /** Runs a compiled page, its answers kept under `url`, starting from those already saved. */
  | { type: 'run'; id: number; page: FunctionBody; url: string; answers: Record<string, string> }
  | { type: 'answer'; id: number; answer: ServerAnswer | { error: string } }

/** What the frame sends the page around it. */
export type FromFrame =
  | { type: 'size'; height: number }
  | { type: 'save'; key: string; value: string }
  | { type: 'call'; id: number; call: ServerCall }
  /** The page's code failed: it throws as it runs, or as it shows. */
  | { type: 'error'; message: string }
  /** The run `id` has shown, what it waits for loaded. */
  | { type: 'shown'; id: number }

/** The address of the frame, which the server sends sandboxed (`apps/ecam/csp.ts`). */
export const FRAME_PATH = '/playground/frame'
/** Where the site's server functions answer, which the frame may reach only through the page around it. */
export const SERVER_FUNCTIONS = '/_server'

/** A request's or response's headers, as a message carries them. */
export function listHeaders(headers: Headers) {
  const list: [string, string][] = []
  headers.forEach((value, name) => list.push([name, value]))
  return list
}
