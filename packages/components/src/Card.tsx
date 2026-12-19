import { type PathEnd } from '@solidjs/router'
import { type JSX } from '@solidjs/web'
import { Show } from 'solid-js'
import { cn } from './classes'

/**
 * A card linking to a page, with an image, such as on a course's home page.
 *
 * @example
 * <Card image="/images/derivees.png" href="/MA1M/derivees">Les dérivées</Card>
 */
export function Card(props: {
  /** Its address; a plain background without one. */
  image?: string
  href: string | PathEnd
  /** A few words above the title, such as a session's number. */
  label?: JSX.Element
  /** What follows the title, such as the reader's progress. */
  footer?: JSX.Element
  /** Greys the image, as for a page not published yet. */
  muted?: boolean
  /** The card's title. */
  children: JSX.Element
}) {
  return (
    <a
      href={props.href}
      class="group not-prose flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:shadow-lg hover:ring-sky-300 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:outline-none"
    >
      <div class="h-52 overflow-hidden bg-linear-to-br from-sky-700 to-sky-900">
        <Show when={props.image}>
          {(image) => (
            <img
              src={image()}
              alt=""
              class={cn(
                'size-full object-cover transition duration-300 group-hover:scale-105 motion-reduce:transition-none',
                props.muted && 'opacity-40 grayscale',
              )}
            />
          )}
        </Show>
      </div>
      <div class="flex grow flex-col p-5">
        <Show when={props.label}>
          {(label) => <p class="mb-1 text-sm text-slate-500">{label()}</p>}
        </Show>
        <h3 class="font-display text-xl font-semibold text-slate-800 group-hover:text-sky-800">
          {props.children}
        </h3>
        <Show when={props.footer}>
          {(footer) => <div class="mt-auto pt-4 empty:hidden">{footer()}</div>}
        </Show>
      </div>
    </a>
  )
}
