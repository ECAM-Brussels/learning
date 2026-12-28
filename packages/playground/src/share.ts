import * as v from 'valibot'
import { MAX_FILES, MAX_SOURCE_LENGTH, STEP_FILE_NAME, type StepFile } from './tree'

/**
 * What starts a link's hash, which tells its formats apart:
 * a page's source (`v1.`), or a page and its `.step` files, as JSON (`v2.`).
 */
const VERSION = 'v1.'
const PROJECT = 'v2.'

/** What a link opens: a page and its `.step` files. */
export type SharedPage = { source: string; files: StepFile[] }

const SharedPage = v.object({
  source: v.string(),
  files: v.pipe(
    v.array(v.object({ name: v.pipe(v.string(), v.regex(STEP_FILE_NAME)), source: v.string() })),
    v.maxLength(MAX_FILES),
  ),
})

function toBase64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function fromBase64Url(text: string) {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

async function compress(text: string) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()))
}

/** A page and its `.step` files, compressed, as the hash of a link that opens them: the server never sees it. */
export async function encodePage(page: SharedPage) {
  return page.files.length === 0
    ? VERSION + (await compress(page.source))
    : PROJECT + (await compress(JSON.stringify({ source: page.source, files: page.files })))
}

/**
 * The page a link's hash holds, with its `.step` files,
 * or none when it holds none, or one longer than the server reads.
 */
export async function decodePage(hash: string): Promise<SharedPage | undefined> {
  const text = hash.replace(/^#/, '')
  if (text.startsWith(VERSION)) {
    const source = await decompress(text.slice(VERSION.length), MAX_SOURCE_LENGTH)
    return source === undefined ? undefined : { source, files: [] }
  }
  if (!text.startsWith(PROJECT)) return undefined
  // JSON's quotes and escapes, besides the sources.
  const json = await decompress(text.slice(PROJECT.length), 2 * MAX_SOURCE_LENGTH)
  if (json === undefined) return undefined
  try {
    const parsed = v.safeParse(SharedPage, JSON.parse(json))
    if (!parsed.success) return undefined
    const length = parsed.output.files.reduce(
      (total, file) => total + file.source.length,
      parsed.output.source.length,
    )
    return length > MAX_SOURCE_LENGTH ? undefined : parsed.output
  } catch {
    return undefined
  }
}

/**
 * The `.step` file of a link to the step playground, which this one took the place of, or none.
 */
export async function decodeStepLink(hash: string): Promise<string | undefined> {
  const text = hash.replace(/^#/, '')
  if (!text.startsWith(VERSION)) return undefined
  return decompress(text.slice(VERSION.length), MAX_SOURCE_LENGTH)
}

/** The text that `compress` wrote, or none when it is longer than `max`: a few bytes can unpack into a great many. */
async function decompress(compressed: string, max: number): Promise<string | undefined> {
  try {
    const bytes = fromBase64Url(compressed)
    const reader = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'))
      .pipeThrough(new TextDecoderStream())
      .getReader()
    let source = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return source
      source += value
      if (source.length > max) {
        await reader.cancel()
        return undefined
      }
    }
  } catch {
    return undefined
  }
}
