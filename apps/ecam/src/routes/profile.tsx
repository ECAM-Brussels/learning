import {
  Boundary,
  CourseProgress,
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
      <main class="rounded-b-xl bg-white p-8 pb-16 shadow-sm">
        <Boundary>
          <Show
            when={user()}
            fallback={
              <p>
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
                <Boundary fallback="Chargement de votre progression...">
                  <Progress />
                </Boundary>
              </>
            )}
          </Show>
        </Boundary>
      </main>
    </Meta>
  )
}

function Identity(props: { name: string; email: string }) {
  const role = createMemo(() => getRole())
  return (
    <header class="mb-8 flex flex-wrap items-center gap-x-4 gap-y-2">
      <h1 class="text-3xl font-bold text-sky-900">{props.name}</h1>
      <Show when={role() !== 'guest' && role()}>
        {(role) => (
          <span class="rounded-full bg-sky-100 px-3 py-1 text-sm text-sky-800">
            {roles[role() as keyof typeof roles]}
          </span>
        )}
      </Show>
      <p class="w-full text-gray-500">{props.email}</p>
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
      <div class="grid gap-x-12 lg:grid-cols-2">
        <Recent pages={visited()} />
        <ToReview pages={visited()} />
      </div>
      <ByCourse pages={pages()} />
    </Show>
  )
}

function Section(props: { title: string; children: JSX.Element }) {
  return (
    <section class="mb-8">
      <h2 class="mb-4 text-xl font-bold text-gray-700">{props.title}</h2>
      {props.children}
    </section>
  )
}

function Recent(props: { pages: PageProgress[] }) {
  return (
    <Section title="Reprendre là où vous en étiez">
      <ul class="text-sm">
        <For each={props.pages.slice(0, 4)}>
          {(page) => (
            <li class="flex flex-wrap items-baseline gap-x-2 py-1">
              <a href={page.url} class="font-bold text-sky-800 hover:underline">
                {page.title}
              </a>
              <span class="text-xs text-gray-500">
                <Show when={page.course}>{(course) => <>{course()} · </>}</Show>
                {dateFormat.format(page.lastActive)}
              </span>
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
    <li class="flex flex-wrap items-baseline gap-x-2 gap-y-1 py-1">
      <a href={props.page.url} class="font-bold text-sky-800 hover:underline">
        {props.page.title}
      </a>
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
    <Section title="Ma progression">
      <Show
        when={courses().length > 0}
        fallback={<p class="text-gray-500">Vous n'avez encore répondu à aucun exercice.</p>}
      >
        <ProgressLegend class="mb-2" />
        <For each={courses()}>
          {({ course, pages }) => <CourseProgress title={course} pages={pages} />}
        </For>
      </Show>
    </Section>
  )
}
