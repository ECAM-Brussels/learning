import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import {
  Boundary,
  CourseProgress,
  Fa,
  Meta,
  ProgressLegend,
  statusColors,
  useStatusLabel,
} from '@learning/components'
import {
  exerciseAnchor,
  getMyProgress,
  getRole,
  getUser,
  login,
  type PageProgress,
} from '@learning/core'
import { type RouteDefinition } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { createMemo, For, Show } from 'solid-js'
import { paths } from '../router'

export const route = {
  preload() {
    void getUser()
    void getRole()
    void getMyProgress()
  },
} satisfies RouteDefinition

type Exercise = PageProgress['exercises'][number]
const roles = {
  student: 'Étudiant·e',
  teacher: 'Enseignant·e',
  admin: 'Administrateur·rice',
} as const

// The server and the browser must write the same date, whatever their time zones.
const dateFormat = new Intl.DateTimeFormat('fr-BE', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Brussels',
})

export default function Profile() {
  const user = createMemo(() => getUser())
  return (
    <Meta href={paths.profile} title="Mon profil">
      <main class="overflow-hidden rounded-b-xl bg-white pb-8 shadow-sm">
        <Boundary>
          <Show
            when={user()}
            fallback={
              <p class="p-8">
                Connectez-vous pour retrouver votre progression.{' '}
                <button
                  class="cursor-pointer text-sky-800 underline"
                  onClick={async () => {
                    await login({ provider: 'microsoft' })
                  }}
                >
                  Se connecter
                </button>
              </p>
            }
          >
            {(user) => (
              <>
                <Identity name={user().name} email={user().email} />
                <div class="px-8">
                  <Boundary
                    fallback={<p class="text-gray-500">Chargement de votre progression...</p>}
                  >
                    <Progress />
                  </Boundary>
                </div>
              </>
            )}
          </Show>
        </Boundary>
      </main>
    </Meta>
  )
}

/** Up to two initials, from the first and last words of a name. */
const initials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean)
  return [words[0], words.length > 1 ? words.at(-1) : undefined]
    .map((word) => word?.[0]?.toUpperCase() ?? '')
    .join('')
}

function Identity(props: { name: string; email: string }) {
  const role = createMemo(() => getRole())
  return (
    <header class="mb-8 flex items-center gap-5 bg-linear-to-r from-sky-50 to-white px-8 py-8">
      <div
        class="flex size-16 shrink-0 items-center justify-center rounded-full bg-sky-800 text-2xl font-bold text-white"
        aria-hidden="true"
      >
        {initials(props.name)}
      </div>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 class="text-3xl font-bold text-sky-900">{props.name}</h1>
          <Show when={role() !== 'guest' && role()}>
            {(role) => (
              <span class="rounded-full bg-sky-100 px-3 py-0.5 text-sm text-sky-800">
                {roles[role() as keyof typeof roles]}
              </span>
            )}
          </Show>
        </div>
        <p class="truncate text-gray-500">{props.email}</p>
      </div>
    </header>
  )
}

function Progress() {
  const pages = createMemo(async () => (await getMyProgress()) ?? [], { name: 'my-progress' })
  const visited = createMemo(
    () =>
      pages()
        .filter((page) => page.lastActive)
        .toSorted((a, b) => b.lastActive!.getTime() - a.lastActive!.getTime()),
    { name: 'visited-pages' },
  )
  return (
    <Show
      when={visited().length > 0}
      fallback={
        <p class="text-gray-500">
          Vous n'avez encore ouvert aucun exercice. Vos réponses apparaîtront ici dès que vous en
          aurez commencé un.
        </p>
      }
    >
      <Summary pages={pages()} />
      <div class="grid gap-x-6 lg:grid-cols-2">
        <Recent pages={visited()} />
        <ToReview pages={visited()} />
      </div>
      <ByCourse pages={pages()} />
    </Show>
  )
}

function Summary(props: { pages: PageProgress[] }) {
  const exercises = createMemo(() => props.pages.flatMap((page) => page.exercises), {
    name: 'all-exercises',
  })
  const count = (statuses: string[]) =>
    exercises().filter((exercise) => statuses.includes(exercise.status)).length
  const courses = () =>
    new Set(
      props.pages
        .filter((page) => page.exercises.some((exercise) => exercise.status !== 'todo'))
        .map((page) => page.course),
    ).size
  return (
    <dl class="mb-6 grid grid-cols-3 gap-4">
      <Figure value={count(['correct'])} label="exercices réussis" class="text-green-700" />
      <Figure value={count(['incorrect', 'started'])} label="à revoir" class="text-red-700" />
      <Figure value={courses()} label={courses() > 1 ? 'cours suivis' : 'cours suivi'} />
    </dl>
  )
}

function Figure(props: { value: number; label: string; class?: string }) {
  return (
    <div class="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
      <dd class={['text-2xl font-bold', props.class ?? 'text-sky-900']}>{props.value}</dd>
      <dt class="text-sm text-gray-500">{props.label}</dt>
    </div>
  )
}

function Section(props: { title: string; aside?: JSX.Element; children: JSX.Element }) {
  return (
    <section class="mb-6 rounded-xl border border-gray-200 p-5">
      <header class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 class="text-lg font-bold text-gray-700">{props.title}</h2>
        {props.aside}
      </header>
      {props.children}
    </section>
  )
}

function Recent(props: { pages: PageProgress[] }) {
  return (
    <Section title="Reprendre là où vous en étiez">
      <ul class="-mx-2 text-sm">
        <For each={props.pages.slice(0, 4)}>
          {(page) => (
            <li>
              <a
                href={page.url}
                class="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-sky-50"
              >
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-bold text-sky-800">{page.title}</span>
                  <span class="block truncate text-xs text-gray-500">
                    <Show when={page.course !== page.title && page.course}>
                      {(course) => <>{course()} · </>}
                    </Show>
                    {dateFormat.format(page.lastActive)}
                  </span>
                </span>
                <Fa icon={faChevronRight} class="text-xs text-gray-300 group-hover:text-sky-800" />
              </a>
            </li>
          )}
        </For>
      </ul>
    </Section>
  )
}

/** Pages shown in "À revoir" before the reader asks for the others. */
const reviewShown = 3

function ToReview(props: { pages: PageProgress[] }) {
  const pages = createMemo(
    () =>
      props.pages
        .map((page) => ({
          page,
          exercises: page.exercises.filter((exercise) =>
            ['incorrect', 'started'].includes(exercise.status),
          ),
        }))
        .filter(({ exercises }) => exercises.length > 0),
    { name: 'to-review' },
  )
  const hidden = () => pages().length - reviewShown
  return (
    <Section title="À revoir">
      <Show
        when={pages().length > 0}
        fallback={<p class="text-gray-500">Aucun exercice échoué ou inachevé. Bravo !</p>}
      >
        <ul class="text-sm">
          <For each={pages().slice(0, reviewShown)}>{(entry) => <ReviewLine {...entry} />}</For>
        </ul>
        <Show when={hidden() > 0}>
          <details class="group text-sm">
            <summary class="cursor-pointer py-1 text-gray-500 hover:text-sky-800">
              <span class="group-open:hidden">
                Voir {hidden() > 1 ? `les ${hidden()} autres pages` : "l'autre page"}
              </span>
              <span class="hidden group-open:inline">Masquer</span>
            </summary>
            <ul>
              <For each={pages().slice(reviewShown)}>{(entry) => <ReviewLine {...entry} />}</For>
            </ul>
          </details>
        </Show>
      </Show>
    </Section>
  )
}

function ReviewLine(props: { page: PageProgress; exercises: Exercise[] }) {
  const label = useStatusLabel()
  const inSequence = (sequenceId: string) =>
    props.page.exercises.filter((exercise) => exercise.sequenceId === sequenceId).length > 1
  return (
    <li class="py-1.5">
      <a href={props.page.url} class="font-bold text-sky-800 hover:underline">
        {props.page.title}
      </a>
      <span class="mt-1 flex flex-wrap gap-1">
        <For each={props.exercises}>
          {(exercise) => (
            <a
              href={`${props.page.url}#${exerciseAnchor(exercise.sequenceId)}`}
              class={[
                'rounded px-2 py-0.5 text-xs hover:underline',
                statusColors[exercise.status].badge,
              ]}
              title={label(exercise.status)}
            >
              {exercise.sequenceId}
              <Show when={!exercise.generated && inSequence(exercise.sequenceId)}>
                {' '}
                {exercise.sequencePosition + 1}
              </Show>
            </a>
          )}
        </For>
      </span>
    </li>
  )
}

function ByCourse(props: { pages: PageProgress[] }) {
  const courses = createMemo(
    () => {
      const byCourse = Map.groupBy(props.pages, (page) => page.course ?? 'Autres pages')
      return (
        [...byCourse]
          .map(([course, pages]) => ({
            course,
            pages: pages.toSorted((a, b) => a.url.localeCompare(b.url, 'fr', { numeric: true })),
          }))
          // A course appears once the user answered one of its exercises: opening a page answers none.
          .filter(({ pages }) =>
            pages.some((page) => page.exercises.some((e) => e.status !== 'todo')),
          )
      )
    },
    { name: 'by-course' },
  )
  return (
    <Section title="Ma progression" aside={<ProgressLegend />}>
      <Show
        when={courses().length > 0}
        fallback={<p class="text-gray-500">Vous n'avez encore répondu à aucun exercice.</p>}
      >
        <div class="[&>details:last-child]:border-b-0">
          <For each={courses()}>
            {({ course, pages }) => <CourseProgress title={course} pages={pages} />}
          </For>
        </div>
      </Show>
    </Section>
  )
}
