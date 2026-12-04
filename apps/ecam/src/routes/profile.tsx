import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { Boundary, Fa, Meta } from '@learning/components'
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
type Status = 'correct' | 'incorrect' | 'started' | 'opened'

const statuses = {
  correct: { label: 'Réussis', bar: 'bg-green-600', badge: 'bg-green-100 text-green-800' },
  incorrect: { label: 'Échoués', bar: 'bg-red-600', badge: 'bg-red-100 text-red-800' },
  started: { label: 'En cours', bar: 'bg-amber-400', badge: 'bg-amber-100 text-amber-800' },
  opened: { label: 'Pas encore répondu', bar: 'bg-gray-300', badge: 'bg-gray-100 text-gray-600' },
} as const satisfies Record<Status, { label: string; bar: string; badge: string }>

function statusOf(exercise: Exercise): Status {
  if (exercise.correct === true) return 'correct'
  if (exercise.correct === false) return 'incorrect'
  return exercise.submitted ? 'started' : 'opened'
}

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

const titleOf = (page: PageProgress) => page.title ?? page.url.split('/').pop() ?? page.url

export default function Profile() {
  const user = createMemo(() => getUser())
  return (
    <Meta href={paths.profile} title="Mon profil">
      <main class="rounded-b-xl bg-white p-8 pb-16 shadow-sm">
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
  return (
    <Show
      when={pages().length > 0}
      fallback={
        <p class="text-gray-500">
          Vous n'avez encore ouvert aucun exercice. Vos réponses apparaîtront ici dès que vous en
          aurez commencé un.
        </p>
      }
    >
      <div class="grid gap-x-12 lg:grid-cols-2">
        <Recent pages={pages()} />
        <ToReview pages={pages()} />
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
                {titleOf(page)}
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
          exercises: page.exercises
            .filter((exercise) => ['incorrect', 'started'].includes(statusOf(exercise)))
            .toSorted(
              (a, b) =>
                a.sequenceId.localeCompare(b.sequenceId) || a.sequencePosition - b.sequencePosition,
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
  const inSequence = (sequenceId: string) =>
    props.page.exercises.filter((exercise) => exercise.sequenceId === sequenceId).length > 1
  return (
    <li class="flex flex-wrap items-baseline gap-x-2 gap-y-1 py-1">
      <a href={props.page.url} class="font-bold text-sky-800 hover:underline">
        {titleOf(props.page)}
      </a>
      <For each={props.exercises}>
        {(exercise) => (
          <a
            href={`${props.page.url}#${exerciseAnchor(exercise.sequenceId)}`}
            class={[
              'rounded px-2 py-0.5 text-xs hover:underline',
              statuses[statusOf(exercise)].badge,
            ]}
            title={statuses[statusOf(exercise)].label}
          >
            {exercise.sequenceId}
            <Show when={inSequence(exercise.sequenceId)}> {exercise.sequencePosition + 1}</Show>
          </a>
        )}
      </For>
    </li>
  )
}

function ByCourse(props: { pages: PageProgress[] }) {
  const courses = createMemo(
    () => {
      // Opening a page saves its exercises unanswered: only an answer counts as work done.
      const worked = props.pages.filter((page) => page.exercises.some((e) => e.submitted))
      const byCourse = Map.groupBy(worked, (page) => page.course ?? 'Autres pages')
      return [...byCourse].map(([course, pages]) => ({
        course,
        pages: pages.toSorted((a, b) => a.url.localeCompare(b.url, 'fr', { numeric: true })),
      }))
    },
    { name: 'by-course' },
  )
  return (
    <Section title="Ma progression">
      <Show
        when={courses().length > 0}
        fallback={<p class="text-gray-500">Vous n'avez encore répondu à aucun exercice.</p>}
      >
        <ul class="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
          <For each={Object.keys(statuses) as Status[]}>
            {(status) => (
              <li class="flex items-center gap-1">
                <span class={['inline-block size-2.5 rounded-full', statuses[status].bar]} />
                {statuses[status].label}
              </li>
            )}
          </For>
        </ul>
        <For each={courses()}>
          {({ course, pages }) => (
            <details class="group border-b border-gray-100">
              <summary class="grid cursor-pointer list-none grid-cols-[1fr_2fr_3rem] items-center gap-4 py-2 hover:bg-sky-50 [&::-webkit-details-marker]:hidden">
                <span class="flex items-center gap-2 font-bold text-gray-700">
                  <Fa icon={faChevronRight} class="text-xs text-gray-400 group-open:rotate-90" />
                  {course}
                </span>
                <ProgressBar exercises={pages.flatMap((page) => page.exercises)} />
              </summary>
              <div class="pb-2">
                <For each={pages}>
                  {(page) => (
                    <div class="grid grid-cols-[1fr_2fr_3rem] items-center gap-4 py-1 text-sm">
                      <a href={page.url} class="pl-6 text-sky-800 hover:underline">
                        {titleOf(page)}
                      </a>
                      <ProgressBar exercises={page.exercises} />
                    </div>
                  )}
                </For>
              </div>
            </details>
          )}
        </For>
      </Show>
    </Section>
  )
}

/** A bar of the exercises' statuses, then how many succeeded: two cells of a grid row. */
function ProgressBar(props: { exercises: Exercise[] }) {
  const counts = createMemo(() => {
    const counts = { correct: 0, incorrect: 0, started: 0, opened: 0 }
    for (const exercise of props.exercises) counts[statusOf(exercise)]++
    return counts
  })
  const total = () => props.exercises.length
  const segments = () =>
    (Object.keys(statuses) as Status[])
      .map((status) => ({ status, count: counts()[status] }))
      .filter(({ count }) => count > 0)
  const summary = () =>
    segments()
      .map(({ status, count }) => `${statuses[status].label}\u00a0: ${count}`)
      .join(', ')
  return (
    <>
      <div
        class="flex h-3 w-full overflow-hidden rounded-full bg-gray-100"
        role="img"
        aria-label={summary()}
        title={summary()}
      >
        <For each={segments()}>
          {(segment) => (
            <div
              class={statuses[segment.status].bar}
              style={{ width: `${(100 * segment.count) / total()}%` }}
            />
          )}
        </For>
      </div>
      <span class="text-right text-sm whitespace-nowrap text-gray-500">
        {counts().correct}/{total()}
      </span>
    </>
  )
}
