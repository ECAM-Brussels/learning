import type { JSX } from '@solidjs/web'
import { Show } from 'solid-js'
import { cn, tw } from './classes'

/** The classes of a hero's main link or button. */
export const heroButton = tw`inline-block cursor-pointer rounded-lg bg-white px-6 py-3 font-display text-lg font-semibold text-sky-950 transition-colors hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-sky-950 focus-visible:outline-none`

/** The classes of a link beside a hero's main one. */
export const heroSecondaryButton = tw`inline-block cursor-pointer rounded-lg px-6 py-3 font-display text-lg font-semibold text-white ring-1 ring-sky-200/60 transition-colors ring-inset hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none`

/**
 * A band as wide as the window that opens a page: its title, what follows it, and a picture or an `aside`.
 * `compact` keeps what comes below within sight:
 * the band is less high, and leaves the `aside` out on a small screen, where it would come first.
 *
 * @example
 * <Hero title="Méthodes numériques" label="MN1M" image={banner}>
 *   <p>Calculer avec Python ce qu'on ne sait pas calculer à la main.</p>
 * </Hero>
 */
export function Hero(props: {
  title: JSX.Element
  /** A few words above the title, such as a course's code. */
  label?: JSX.Element
  /** The address of a picture, which fades into the band behind the text. */
  image?: string
  /** What stands beside the text, such as a carousel. */
  aside?: JSX.Element
  compact?: boolean
  children?: JSX.Element
}) {
  return (
    // The shadow spreads the background over the window's width, which the container doesn't reach.
    <section
      class={cn(
        'not-prose relative isolate grid items-center gap-12 bg-sky-950 py-14 shadow-[0_0_0_100vmax_var(--color-sky-950)] [clip-path:inset(0_-100vmax)] lg:grid-cols-2 lg:py-16',
        props.compact && 'py-10 lg:py-8',
      )}
    >
      <Show when={props.image}>
        {(image) => (
          <img
            src={image()}
            alt=""
            class="absolute inset-y-0 right-0 -z-10 size-full mask-x-from-85% mask-x-to-100% object-cover opacity-20 lg:w-3/5 lg:mask-l-from-50% lg:mask-l-to-100% lg:opacity-100"
          />
        )}
      </Show>
      <div class="text-sky-100">
        <Show when={props.label}>
          {(label) => (
            <p class="mb-3 font-display text-lg font-semibold tracking-wide text-sky-300">
              {label()}
            </p>
          )}
        </Show>
        <h1
          class={cn(
            'font-display text-5xl/tight font-semibold text-balance text-white lg:text-6xl',
            props.compact && 'text-4xl/tight lg:text-5xl/tight',
          )}
        >
          {props.title}
        </h1>
        {props.children}
      </div>
      <Show when={props.aside}>
        {(aside) => <div class={cn('min-w-0', props.compact && 'hidden lg:block')}>{aside()}</div>}
      </Show>
    </section>
  )
}
