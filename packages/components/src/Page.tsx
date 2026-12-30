import { faChevronDown, faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { MDXProvider } from '@learning/mdx'
import { useLocation } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import {
  createContext,
  createMemo,
  createSignal,
  For,
  latest,
  onSettled,
  Show,
  type Accessor,
  type ParentComponent,
} from 'solid-js'
import { Boundary, Skeleton } from './Boundary'
import { cn } from './classes'
import { RendersWhenNear } from './ClientOnly'
import { Fa } from './Fa'
import { Heading } from './Heading'
import { useCrumbs, useLang, useShowsTOC, type Lang } from './Meta'

export type TOCEntry = {
  title: () => JSX.Element
  level: 1 | 2 | 3 | 4 | 5 | 6
  element: HTMLElement
}

export const TOCContext = createContext<{
  entries: Accessor<TOCEntry[]>
  register: (entry: TOCEntry) => () => void
} | null>(null)

const byDocumentOrder = (a: TOCEntry, b: TOCEntry) =>
  a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1

const labels = {
  fr: {
    show: 'Afficher la table des matières',
    hide: 'Masquer la table des matières',
    contents: 'Table des matières',
    loading: 'Chargement de la page',
  },
  en: {
    show: 'Show the table of contents',
    hide: 'Hide the table of contents',
    contents: 'Contents',
    loading: 'Loading the page',
  },
} satisfies Record<Lang, Record<string, string>>

export const Page: ParentComponent<{
  title?: JSX.Element
  /** For a layout, where the page sits outside the course's `Meta`. */
  lang?: Lang
  /**
   * The address of the home page, if it is a `LandingPage` or a `CourseHome`:
   * it is open, its hero at the top, rather than a sheet of paper with a table of contents.
   * Never found with `:has()`, which makes each element a 3D figure adds restyle the whole page.
   */
  home?: string
  /** The reader's work on the page, such as `MyPageProgress`, beside the table of contents. */
  status?: JSX.Element
  /**
   * A `Hero` that opens every page of the layout, as wide as the page, above the text and its table of contents,
   * such as a skill's (`apps/ecam/src/routes/skills/_layout.tsx`). A home page's `LandingPage` has its own.
   */
  hero?: JSX.Element
  /**
   * Links to the other pages of the layout, such as the parts of the documentation,
   * above the table of contents, on a screen wide enough for it: the layout links them below its pages too.
   */
  nav?: JSX.Element
}> = (props) => {
  const location = useLocation()
  const isHome = () =>
    props.home !== undefined && location.pathname.replace(/\/$/, '') === props.home
  const parentLang = useLang()
  const label = () => labels[props.lang ?? parentLang()]
  const [entries, setEntries] = createSignal<TOCEntry[]>([], { name: 'toc-entries' })
  const toc = createMemo(() => entries().filter((entry) => entry.level <= 3), { name: 'toc' })

  const [scrolled, setScrolled] = createSignal(0, { name: 'toc-scrolled' })
  const active = createMemo(
    () => {
      scrolled()
      const index = toc().findLastIndex((entry) => entry.element.getBoundingClientRect().top <= 100)
      return Math.max(index, 0)
    },
    { name: 'toc-active' },
  )
  // At once, even while an exercise that scrolling brought on screen is being saved, which holds what was written with it.
  const isActive = (index: number) => latest(active) === index
  onSettled(() => {
    const onScroll = () => setScrolled((n) => n + 1)
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', onScroll, { capture: true })
  })

  const wantsTOC = useShowsTOC()
  const showsTOC = () => wantsTOC() && !isHome()
  let bar!: HTMLDetailsElement
  const crumbs = useCrumbs()
  /** "Séance 3" of "Séance 3: Différences finies", the page's place in its course. */
  const place = () => {
    const title = crumbs.at(-1)?.title
    return title?.includes(':') ? title.split(':')[0]!.trim() : undefined
  }
  const [hidden, setHidden] = createSignal(false, { name: 'toc-hidden' })

  const context = {
    entries: toc,
    register: (entry: TOCEntry) => {
      setEntries((entries) => [...entries, entry].sort(byDocumentOrder))
      return () => setEntries((entries) => entries.filter((e) => e !== entry))
    },
  }

  return (
    <div data-landing={isHome() ? '' : undefined} class="relative container mx-auto w-screen pb-1">
      <Show when={props.hero}>{(hero) => <div class="px-4 sm:px-8">{hero()}</div>}</Show>
      <div class="xl:flex">
        {/* Below xl, where the contents would follow the page: a bar that stays in sight. */}
        <Show when={showsTOC()}>
          <details
            ref={bar}
            class="group/bar sticky top-(--sticky-navbar,0px) z-30 bg-white/95 shadow-sm backdrop-blur-sm xl:hidden print:hidden"
          >
            <summary class="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 sm:px-8 [&::-webkit-details-marker]:hidden">
              <Show
                when={toc()[latest(active)]}
                fallback={<span class="text-sm text-slate-500">{label().contents}</span>}
              >
                {(entry) => (
                  <>
                    <Show when={place()}>
                      {(place) => (
                        <span class="shrink-0 text-xs font-semibold text-slate-500">{place()}</span>
                      )}
                    </Show>
                    <span class="text-xs text-slate-400 tabular-nums">
                      {latest(active) + 1}/{toc().length}
                    </span>
                    <span class="truncate text-sm font-semibold text-sky-900">
                      {entry().title()}
                    </span>
                  </>
                )}
              </Show>
              <Show when={props.status}>
                {(status) => <div class="ml-auto w-24 shrink-0 sm:w-40">{status()}</div>}
              </Show>
              <Fa
                icon={faChevronDown}
                class="ml-auto shrink-0 text-xs text-slate-400 transition-transform group-open/bar:rotate-180"
              />
            </summary>
            <div class="h-0.5 bg-slate-100">
              <div
                class="h-full bg-sky-600 transition-[width]"
                style={{ width: `${(100 * (latest(active) + 1)) / Math.max(toc().length, 1)}%` }}
              />
            </div>
            <nav
              aria-label={label().contents}
              class="max-h-[60dvh] overflow-y-auto px-4 py-2 sm:px-8"
              onClick={() => (bar.open = false)}
            >
              <TOCLinks entries={toc()} isActive={isActive} />
            </nav>
          </details>
        </Show>
        <main
          class={cn(
            'prose grow overflow-auto scroll-smooth rounded-b-xl bg-white p-4 pb-200 wrap-break-word shadow-sm sm:p-8 sm:pb-200',
            'prose-strong:font-display',
            'prose-code:rounded-sm prose-code:bg-slate-100 prose-code:px-1 prose-code:py-0.5 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none',
            hidden() || !showsTOC() ? 'max-w-none' : 'max-w-270',
            isHome() &&
              'flex max-w-none flex-col overflow-visible rounded-none bg-transparent py-0 pb-16 shadow-none sm:py-0 sm:pb-16',
          )}
        >
          <MDXProvider
            components={{
              h1: (attrs) => <Heading level={1}>{attrs.children}</Heading>,
              h2: (attrs) => <Heading level={2}>{attrs.children}</Heading>,
              h3: (attrs) => <Heading level={3}>{attrs.children}</Heading>,
              h4: (attrs) => <Heading level={4}>{attrs.children}</Heading>,
            }}
          >
            <TOCContext value={context}>
              <RendersWhenNear value={true}>
                <Boundary
                  fallback={
                    <Skeleton label={label().loading} class="mt-2">
                      <Skeleton.Bar class="mb-3 h-9 w-2/3" />
                      <Skeleton.Bar />
                      <Skeleton.Bar class="w-11/12" />
                      <Skeleton.Bar class="w-4/5" />
                      <Skeleton.Bar class="mt-4 h-40" />
                    </Skeleton>
                  }
                >
                  {props.children}
                </Boundary>
              </RendersWhenNear>
            </TOCContext>
          </MDXProvider>
        </main>
        <Show when={showsTOC()}>
          <aside class="sticky top-(--sticky-navbar,0px) flex max-w-96 text-slate-600 max-xl:hidden xl:h-[calc(100dvh-var(--sticky-navbar,0px))] print:hidden">
            <button
              type="button"
              aria-label={hidden() ? label().show : label().hide}
              title={hidden() ? label().show : label().hide}
              aria-expanded={hidden() ? 'false' : 'true'}
              class="group flex w-3 shrink-0 cursor-pointer items-center justify-center self-stretch"
              onClick={() => setHidden((hidden) => !hidden)}
            >
              <span class="flex h-10 w-2.5 items-center justify-center rounded-full bg-slate-200 text-[0.5rem] text-slate-400 transition-colors group-hover:bg-slate-300 group-hover:text-slate-700 group-focus-visible:bg-sky-200 group-focus-visible:text-sky-800">
                <Fa icon={hidden() ? faChevronLeft : faChevronRight} />
              </span>
            </button>
            <Show when={!hidden()}>
              <nav class="max-h-full overflow-y-auto py-4 pr-4 pl-1">
                <Show when={place()}>
                  {(place) => (
                    <p class="my-2 pl-2 font-display font-semibold text-sky-900">{place()}</p>
                  )}
                </Show>
                <Show when={props.status}>
                  {(status) => <div class="mb-4 pl-2">{status()}</div>}
                </Show>
                <Show when={props.nav}>{(nav) => <div class="mb-6">{nav()}</div>}</Show>
                <h1 class="my-2 pl-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                  {label().contents}
                </h1>
                <TOCLinks entries={toc()} isActive={isActive} />
              </nav>
            </Show>
          </aside>
        </Show>
      </div>
    </div>
  )
}

/** The links of the table of contents, the section being read highlighted. */
function TOCLinks(props: { entries: TOCEntry[]; isActive: (index: number) => boolean }) {
  return (
    <For each={props.entries}>
      {(entry, i) => (
        <a
          replace
          href={`#${i()}`}
          class={[
            'block border-l-2 py-1.5 text-sm/snug transition-colors',
            {
              'pl-2': entry.level === 1,
              'pl-4': entry.level === 2,
              'pl-6': entry.level === 3,
              'border-sky-600 bg-sky-50 text-sky-900': props.isActive(i()),
              'border-slate-200 hover:border-slate-400 hover:text-slate-900': !props.isActive(i()),
            },
          ]}
        >
          {entry.title()}
        </a>
      )}
    </For>
  )
}
