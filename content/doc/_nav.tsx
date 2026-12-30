import { faArrowLeft, faArrowRight } from '@fortawesome/free-solid-svg-icons'
import { Fa } from '@learning/components'
import { paths } from '@learning/ecam/router'
import { useLocation } from '@solidjs/router'
import { createMemo, For, Show } from 'solid-js'
import { listPages, modes, type DocMode } from './_contents'

const normalize = (pathname: string) => pathname.replace(/\/$/, '') || '/'

/** The page being read, its mode and its place in the mode's reading order; on the home page, none. */
function useCurrent() {
  const location = useLocation()
  return createMemo(
    () => {
      const pathname = normalize(location.pathname)
      const developers = pathname.startsWith(paths.doc.dev())
      const mode: DocMode = developers ? modes.developers : modes.teachers
      const pages = listPages(mode)
      const index = pages.findIndex((page) => normalize(page.href) === pathname)
      return { pathname, mode, developers, pages, index, page: pages[index] }
    },
    { name: 'doc-current-page' },
  )
}

/** The two modes, side by side, the one being read highlighted. */
function ModeSwitch(props: { developers: boolean }) {
  return (
    <div class="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-center text-xs font-semibold">
      <a
        href={modes.teachers.home}
        class={
          props.developers
            ? 'rounded-md px-2 py-1.5 text-slate-500 hover:text-slate-900'
            : 'rounded-md bg-white px-2 py-1.5 text-sky-900 shadow-sm'
        }
      >
        {modes.teachers.title}
      </a>
      <a
        href={modes.developers.home}
        class={
          props.developers
            ? 'rounded-md bg-white px-2 py-1.5 text-sky-900 shadow-sm'
            : 'rounded-md px-2 py-1.5 text-slate-500 hover:text-slate-900'
        }
      >
        {modes.developers.title}
      </a>
    </div>
  )
}

/** The parts of the mode being read, the pages of the current part unfolded. */
export function DocSidebar() {
  const current = useCurrent()
  return (
    <nav aria-label="Documentation" class="w-64 pl-2">
      <ModeSwitch developers={current().developers} />
      <ol class="mt-3 space-y-1 text-sm">
        <For each={current().mode.parts}>
          {(part) => (
            <li>
              <Show
                when={current().page?.part === part}
                fallback={
                  <a
                    href={part.pages[0]!.href}
                    class="block py-1 text-slate-500 hover:text-slate-900"
                  >
                    {part.title}
                  </a>
                }
              >
                <p class="py-1 font-semibold text-sky-900">{part.title}</p>
                <ol class="mb-2 border-l-2 border-slate-200">
                  <For each={part.pages}>
                    {(page) => (
                      <li>
                        <a
                          href={page.href}
                          aria-current={page.href === current().page?.href ? 'page' : undefined}
                          class={
                            page.href === current().page?.href
                              ? '-ml-0.5 block border-l-2 border-sky-600 py-1 pl-3 text-sky-900'
                              : 'block py-1 pl-3 text-slate-600 hover:text-slate-900'
                          }
                        >
                          {page.title}
                        </a>
                      </li>
                    )}
                  </For>
                </ol>
              </Show>
            </li>
          )}
        </For>
      </ol>
    </nav>
  )
}

/** Below a page: the previous and the next in its mode, and its part with its pages, for a narrow screen. */
export function DocPager() {
  const current = useCurrent()
  return (
    <Show when={current().page}>
      {(page) => (
        <nav aria-label="Pages voisines" class="not-prose mt-16 border-t border-slate-200 pt-6">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Show when={current().pages[current().index - 1]} fallback={<span />}>
              {(previous) => (
                <a
                  href={previous().href}
                  class="rounded-lg p-3 ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-slate-300"
                >
                  <span class="text-xs text-slate-500">
                    <Fa icon={faArrowLeft} /> Précédent
                  </span>
                  <span class="block font-semibold text-sky-900">{previous().title}</span>
                </a>
              )}
            </Show>
            <Show when={current().pages[current().index + 1]}>
              {(next) => (
                <a
                  href={next().href}
                  class="rounded-lg p-3 text-right ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-slate-300"
                >
                  <span class="text-xs text-slate-500">
                    Suivant <Fa icon={faArrowRight} />
                  </span>
                  <span class="block font-semibold text-sky-900">{next().title}</span>
                  <Show when={next().part !== page().part}>
                    <span class="block text-xs text-slate-500">{next().part.title}</span>
                  </Show>
                </a>
              )}
            </Show>
          </div>
          <div class="mt-8 xl:hidden">
            <DocSidebar />
          </div>
        </nav>
      )}
    </Show>
  )
}

/** The parts of a mode with their pages, for the home page. */
export function DocMap(props: { mode: keyof typeof modes }) {
  return (
    <div class="not-prose grid grid-cols-1 gap-6 md:grid-cols-2">
      <For each={modes[props.mode].parts}>
        {(part, i) => (
          <section class="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <p class="text-xs font-semibold text-slate-400">{i() + 1}</p>
            <h3 class="font-display text-lg font-semibold text-sky-900">
              <a href={part.pages[0]!.href} class="hover:underline">
                {part.title}
              </a>
            </h3>
            <p class="mt-1 text-sm text-slate-600">{part.summary}</p>
            <ul class="mt-3 space-y-1.5 text-sm">
              <For each={part.pages}>
                {(page) => (
                  <li>
                    <a href={page.href} class="font-medium text-sky-800 hover:underline">
                      {page.title}
                    </a>
                    <span class="text-slate-500"> — {page.summary}</span>
                  </li>
                )}
              </For>
            </ul>
          </section>
        )}
      </For>
    </div>
  )
}
