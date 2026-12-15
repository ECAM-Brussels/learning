import { cn } from './classes'

type VideoProps = {
  class?: string
  /** A `.video` script, imported: `import squares from './_squares.video'`. */
  video: { src: string; captions: string }
}

/**
 * A narrated video, rendered from a script (`packages/video`), with its narration as captions.
 * It loads only once played: a page with several videos downloads none until then.
 *
 * @example
 * <Video video={squares} />
 */
export function Video(props: VideoProps) {
  return (
    <video
      controls
      preload="none"
      src={props.video.src}
      class={cn('my-4 aspect-video w-full max-w-3xl rounded-sm bg-black shadow-sm', props.class)}
    >
      <track kind="captions" srclang="fr" label="Français" src={props.video.captions} />
    </video>
  )
}
