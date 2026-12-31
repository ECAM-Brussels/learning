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
  /**
   * Runs a compiled page with the modules of its `.step` files, by the name it imports them under,
   * its answers kept under `url`, starting from those already saved.
   */
  | {
      type: 'run'
      id: number
      page: FunctionBody
      files: Record<string, FunctionBody>
      url: string
      answers: Record<string, string>
    }
  | { type: 'answer'; id: number; answer: ServerAnswer | { error: string } }
  /** Scrolls to a heading of levels 1 to 3, by its place among them, from 0: the one the editor shows. */
  | { type: 'scroll'; heading: number }
  /**
   * How much of the frame, in pixels, is below the bottom of the window, its keyboard showing above that,
   * and whether it is as tall as its page (`grow`), which the page around it then scrolls.
   */
  | { type: 'below'; height: number; grow: boolean }

/** What the frame sends the page around it. */
export type FromFrame =
  | { type: 'size'; height: number }
  /** The keyboard, of this height, has opened for a field whose bottom is there in the frame. */
  | { type: 'keyboard'; height: number; fieldBottom: number }
  | { type: 'save'; key: string; value: string }
  | { type: 'call'; id: number; call: ServerCall }
  /** The page's code failed: it throws as it runs, or as it shows. */
  | { type: 'error'; message: string }
  /** The run `id` has shown, what it waits for loaded. */
  | { type: 'shown'; id: number }
  /** A double click on what starts on this line of the source, counted from 1, for the editor to go there. */
  | { type: 'source'; line: number }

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
