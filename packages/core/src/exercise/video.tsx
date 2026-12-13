import { Youtube } from '@learning/components'
import { createSignal, Show } from 'solid-js'

/**
 * A step's video, folded behind a button until the student asks for it:
 * the player loads then, at the width of the step, and starts playing.
 */
export function StepVideo(props: { src: string }) {
  const [open, setOpen] = createSignal(false, { name: 'step-video-open' })
  const autoplay = () => `${props.src}${props.src.includes('?') ? '&' : '?'}autoplay=1`
  return (
    <div class="mt-2" data-step-video>
      <button
        type="button"
        class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm text-sky-800 hover:bg-sky-100"
        aria-expanded={open() ? 'true' : 'false'}
        onClick={() => void setOpen((o) => !o)}
      >
        <svg viewBox="0 0 20 20" class="size-4 fill-current" aria-hidden="true">
          <Show when={open()} fallback={<path d="M6 4l10 6-10 6z" />}>
            <path d="M5 5h10v10H5z" />
          </Show>
        </svg>
        {open() ? 'Masquer la vidéo' : 'Voir la vidéo explicative'}
      </button>
      <Show when={open()}>
        <Youtube
          src={autoplay()}
          class="mt-2 aspect-video h-auto w-full max-w-2xl rounded-lg shadow-sm"
        />
      </Show>
    </div>
  )
}
