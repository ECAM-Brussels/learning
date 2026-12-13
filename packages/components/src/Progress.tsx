import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import type { JSX } from '@solidjs/web'
import { createMemo, For } from 'solid-js'
import { Fa } from './Fa'
import { useLang, type Lang } from './Meta'
import { cn, tw } from './classes'

export type ExerciseStatus = 'correct' | 'incorrect' | 'started' | 'todo'

/** A page's exercises, as `getMyProgress` in `@learning/core` gives them. */
export type PageStatuses = {
  url: string
  title: string
  exercises: readonly { status: ExerciseStatus }[]
}

/** Every status, in the order bars and legends show them. */
export const exerciseStatuses = [
  'correct',
  'incorrect',
  'started',
  'todo',
] as const satisfies ExerciseStatus[]

/** How many exercises, or students, have each status. */
export type StatusCounts = Readonly<Partial<Record<ExerciseStatus, number>>>

const labels = {
  fr: { correct: 'Réussis', incorrect: 'Échoués', started: 'En cours', todo: 'À faire' },
  en: { correct: 'Passed', incorrect: 'Failed', started: 'In progress', todo: 'To do' },
} satisfies Record<Lang, Record<ExerciseStatus, string>>

/** Each status's colours: `bar` in progress bars, `badge` on an exercise's own label. */
export const statusColors = {
  correct: { bar: tw`bg-green-600`, badge: tw`bg-green-100 text-green-800` },
  incorrect: { bar: tw`bg-red-600`, badge: tw`bg-red-100 text-red-800` },
  started: { bar: tw`bg-amber-400`, badge: tw`bg-amber-100 text-amber-800` },
  todo: { bar: tw`bg-gray-300`, badge: tw`bg-gray-100 text-gray-600` },
} as const satisfies Record<ExerciseStatus, { bar: string; badge: string }>

/** A status's name in the page's language. */
export function useStatusLabel(): (status: ExerciseStatus) => string {
  const lang = useLang()
  return (status) => labels[lang()][status]
}

const separator = { fr: '\u00a0: ', en: ': ' } satisfies Record<Lang, string>

export function countStatuses(items: readonly { status: ExerciseStatus }[]) {
  const counts = { correct: 0, incorrect: 0, started: 0, todo: 0 }
  for (const item of items) counts[item.status]++
  return counts
}

/**
 * A bar with a segment per status, as wide as its share of the counts.
 * `large` also writes each count in its segment; `label` renames the statuses.
 */
export function StatusBar(props: {
  counts: StatusCounts
  label?: (status: ExerciseStatus) => string
  large?: boolean
  class?: string
}) {
  const lang = useLang()
  const statusLabel = useStatusLabel()
  const label = (status: ExerciseStatus) => (props.label ?? statusLabel)(status)
  const segments = createMemo(
    () =>
      exerciseStatuses
        .map((status) => ({ status, count: props.counts[status] ?? 0 }))
        .filter((segment) => segment.count > 0),
    { name: 'status-bar-segments' },
  )
  const total = () => segments().reduce((sum, segment) => sum + segment.count, 0)
  const describe = (segment: { status: ExerciseStatus; count: number }) =>
    `${label(segment.status)}${separator[lang()]}${segment.count}`
  return (
    <div
      class={cn(
        'flex w-full overflow-hidden rounded-full bg-gray-100',
        props.large ? 'h-6' : 'h-3',
        props.class,
      )}
      role="img"
      aria-label={segments().map(describe).join(', ')}
    >
      <For each={segments()} keyed={(segment) => segment.status}>
        {(segment) => (
          <div
            class={[
              'flex items-center justify-center text-xs font-bold text-white transition-[width]',
              statusColors[segment().status].bar,
            ]}
            style={{ width: `${(100 * segment().count) / total()}%` }}
            title={describe(segment())}
          >
            {props.large && segment().count}
          </div>
        )}
      </For>
    </div>
  )
}

/** A bar of the exercises' statuses. */
export function ProgressBar(props: {
  exercises: readonly { status: ExerciseStatus }[]
  class?: string
}) {
  const counts = createMemo(() => countStatuses(props.exercises), { name: 'progress-counts' })
  return <StatusBar counts={counts()} class={props.class} />
}

/** How many exercises succeeded out of all, such as `3/8`. */
export function ProgressCount(props: { exercises: readonly { status: ExerciseStatus }[] }) {
  return (
    <span class="text-right text-sm whitespace-nowrap text-gray-500">
      {props.exercises.filter((exercise) => exercise.status === 'correct').length}/
      {props.exercises.length}
    </span>
  )
}

const row = tw`grid grid-cols-[1fr_2fr_3rem] items-center gap-4`

/** A label, then its exercises' bar and count, aligned with the rows around it. */
export function ProgressRow(props: {
  label: JSX.Element
  exercises: readonly { status: ExerciseStatus }[]
  class?: string
}) {
  return (
    <div class={cn(row, props.class)}>
      {props.label}
      <ProgressBar exercises={props.exercises} />
      <ProgressCount exercises={props.exercises} />
    </div>
  )
}

/** A course's progress in one row, which opens onto a row per page. */
export function CourseProgress(props: { title: string; pages: PageStatuses[]; open?: boolean }) {
  const exercises = createMemo(() => props.pages.flatMap((page) => page.exercises), {
    name: 'course-exercises',
  })
  return (
    <details class="group not-prose border-b border-gray-100" open={props.open}>
      <summary
        class={[
          row,
          'cursor-pointer list-none py-2 hover:bg-sky-50 [&::-webkit-details-marker]:hidden',
        ]}
      >
        <span class="flex items-center gap-2 font-bold text-gray-700">
          <Fa icon={faChevronRight} class="shrink-0 text-xs text-gray-400 group-open:rotate-90" />
          {props.title}
        </span>
        <ProgressBar exercises={exercises()} />
        <ProgressCount exercises={exercises()} />
      </summary>
      <div class="pb-2">
        <For each={props.pages}>
          {(page) => (
            <ProgressRow
              class="py-1 text-sm"
              exercises={page.exercises}
              label={
                <a href={page.url} class="pl-6 text-sky-800 hover:underline">
                  {page.title}
                </a>
              }
            />
          )}
        </For>
      </div>
    </details>
  )
}

/** What each colour of a bar stands for, with how many have it when `counts` is given. */
export function ProgressLegend(props: {
  counts?: StatusCounts
  label?: (status: ExerciseStatus) => string
  class?: string
}) {
  const statusLabel = useStatusLabel()
  const label = (status: ExerciseStatus) => (props.label ?? statusLabel)(status)
  return (
    <ul
      class={cn(
        'not-prose flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-gray-500',
        props.class,
      )}
    >
      <For each={exerciseStatuses}>
        {(status) => (
          <li class="flex items-center gap-1">
            <span class={['inline-block size-2.5 rounded-full', statusColors[status].bar]} />
            {label(status)}
            {props.counts && ` (${props.counts[status] ?? 0})`}
          </li>
        )}
      </For>
    </ul>
  )
}
