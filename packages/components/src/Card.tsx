import { type PathEnd } from '@solidjs/router'
import { type JSX } from '@solidjs/web'
import { Show } from 'solid-js'

/**
 * A card linking to a page, with an optional image, such as on a course's home page.
 *
 * @example
 * <Card image="/images/derivees.png" href="/MA1M/derivees">Les dérivées</Card>
 */
export function Card(props: { image?: string; href: string | PathEnd; children: JSX.Element }) {
  return (
    <a class="not-prose" href={props.href}>
      <section class="rounded-xl bg-white shadow transition ease-in-out hover:scale-105">
        <Show when={props.image}>
          {(image) => <img src={image()} class="h-90 w-full rounded-t-xl object-cover" />}
        </Show>
        <div class="prose px-4 py-4 font-semibold text-slate-800">{props.children}</div>
      </section>
    </a>
  )
}
