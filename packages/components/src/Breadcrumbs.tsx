import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { createMemo, For, Show } from 'solid-js'
import { Fa } from './Fa'
import { useCrumbs } from './Meta'

export function BreadCrumbs() {
  const levels = useCrumbs()
  const crumbs = createMemo(() => levels.filter((level) => level.title !== undefined), {
    name: 'breadcrumbs',
  })
  return (
    <ul
      data-breadcrumbs
      class="not-prose mb-6 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0 text-sm text-slate-500"
    >
      <For each={crumbs()}>
        {(crumb, i) => (
          <>
            <li>
              <a href={crumb.href} class="hover:text-sky-800 hover:underline">
                {crumb.title}
              </a>
            </li>
            <Show when={i() < crumbs().length - 1}>
              <li class="flex text-[0.5rem] text-slate-400">
                <Fa icon={faChevronRight} />
              </li>
            </Show>
          </>
        )}
      </For>
    </ul>
  )
}
