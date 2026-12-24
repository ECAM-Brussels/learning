import { MAX_SOURCE_LENGTH } from './tree'

/** What starts a page's source in a link's hash, so that a later format can be told apart. */
const VERSION = 'v1.'

function toBase64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function fromBase64Url(text: string) {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

/** A page's source, compressed, as the hash of a link that opens it: the server never sees it. */
export async function encodeSource(source: string) {
  const stream = new Blob([source]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return VERSION + toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()))
}

/**
 * The source a link's hash holds, or none when it holds none, or one longer than the server reads:
 * a few bytes can unpack into a great many.
 */
export async function decodeSource(hash: string): Promise<string | undefined> {
  const text = hash.replace(/^#/, '')
  if (!text.startsWith(VERSION)) return undefined
  try {
    const bytes = fromBase64Url(text.slice(VERSION.length))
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
      if (source.length > MAX_SOURCE_LENGTH) {
        await reader.cancel()
        return undefined
      }
    }
  } catch {
    return undefined
  }
}
