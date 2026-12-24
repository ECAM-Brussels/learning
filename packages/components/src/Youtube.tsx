import { Show } from 'solid-js'
import { cn } from './classes'

type YoutubeProps = {
  class?: string
  /** In pixels, 315 by default. */
  height?: number
  /** The video's address, as copied from YouTube: `watch?v=`, `youtu.be/`, `shorts/` or `embed/`, with its start time. */
  src: string
  /** In pixels, 560 by default. */
  width?: number
  /** Scales the video, `1` by default. */
  zoom?: number
}

/** A start time as YouTube writes it, `90`, `90s` or `1m30s`, in seconds. */
function readSeconds(time: string | null) {
  const match = time && /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(time)
  if (!match) return undefined
  const [, hours = 0, minutes = 0, seconds = 0] = match
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) || undefined
}

/**
 * The address that embeds a YouTube video, built from the video's id in the address copied from YouTube,
 * or none when it isn't a video's address.
 * The address given is never used as such: a `javascript:` one in a frame would run on the page.
 */
function embedYoutube(src: string): string | undefined {
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return undefined
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined
  const host = url.hostname.replace(/^(?:www|m)\./, '')
  const [, kind, rest] = url.pathname.split('/')
  let id: string | null | undefined
  if (host === 'youtu.be') id = kind
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (kind === 'watch') id = url.searchParams.get('v')
    else if (kind === 'embed' || kind === 'shorts' || kind === 'live') id = rest
  }
  if (!id || !/^[\w-]+$/.test(id)) return undefined
  const start = readSeconds(url.searchParams.get('start') ?? url.searchParams.get('t'))
  // Without cookies until the video plays.
  return `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`
}

/**
 * A YouTube video, by its address.
 *
 * @example
 * <Youtube src="https://www.youtube.com/watch?v=WUvTyaaNkzM" class="mx-auto" />
 */
export function Youtube(props: YoutubeProps) {
  return (
    <Show
      when={embedYoutube(props.src)}
      fallback={
        <p class="text-red-700">
          Cette adresse n'est pas celle d'une vidéo YouTube{'\u00a0'}: {props.src}
        </p>
      }
    >
      {(src) => (
        <iframe
          class={cn('max-w-full', props.class)}
          width={(props.width ?? 560) * (props.zoom ?? 1)}
          height={(props.height ?? 315) * (props.zoom ?? 1)}
          src={src()}
          allow="autoplay; encrypted-media"
          allowfullscreen
        />
      )}
    </Show>
  )
}
