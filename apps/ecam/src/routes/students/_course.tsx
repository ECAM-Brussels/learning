import {
  ProgressBar,
  ProgressCount,
  ProgressLegend,
  Spinner,
  Table,
  tw,
  type TableColumn,
} from '@learning/components'
import { getCourseProgress, type ClassProgress } from '@learning/core'
import { createDeferred, createMemo, isPending, Show } from 'solid-js'
import { paths } from '../../router'
import { dateFormat, roles } from '../_profile'

type Row = ClassProgress['students'][number]
type Exercises = Row['pages'][number]['exercises']

const correct = (exercises: Exercises) =>
  exercises.filter((exercise) => exercise.status === 'correct').length

/**
 * Each student of a course, a row with their progress on each of its pages.
 * Nothing is summed up over the class: anyone who opened an exercise counts, visitors from other classes too.
 */
export function CourseTable(props: { course: string }) {
  // Deferred, so that choosing another course doesn't hold the navigation:
  // the previous course's table stays, dimmed under a spinner, until the new one arrives.
  const progress = createDeferred(() => getCourseProgress(props.course), { name: 'course-table' })
  const loading = createMemo(() => isPending(progress), { name: 'course-table-loading' })
  const columns = createMemo((): TableColumn<Row>[] => [
    {
      id: 'name',
      header: 'Nom',
      value: (row) => row.student.name,
      cell: (row) => (
        <span class="flex items-center gap-2">
          <a href={paths.students(row.student.id)} class="text-sky-800 hover:underline">
            {row.student.name}
          </a>
          <Show when={row.student.role !== 'student'}>
            <span class="shrink-0 rounded-full bg-sky-100 px-2 text-xs text-sky-800">
              {roles[row.student.role]}
            </span>
          </Show>
        </span>
      ),
      filter: 'text',
      class: tw`whitespace-nowrap`,
    },
    ...progress().pages.map((page, i): TableColumn<Row> => ({
      id: page.url,
      header: (
        <a href={page.url} class="font-normal text-sky-800 hover:underline">
          {page.title}
        </a>
      ),
      label: page.title,
      value: (row) => correct(row.pages[i]?.exercises ?? []),
      format: (value) => `${String(value)}/${total(i)}`,
      cell: (row) => (
        <span class="flex items-center gap-2">
          <ProgressBar exercises={row.pages[i]?.exercises ?? []} class="min-w-12" />
          <ProgressCount exercises={row.pages[i]?.exercises ?? []} />
        </span>
      ),
      class: tw`min-w-36 text-xs`,
    })),
    {
      id: 'total',
      header: 'Réussis',
      value: (row) => correct(row.pages.flatMap((page) => page.exercises)),
      format: (value) => `${String(value)}/${total()}`,
      align: 'right',
      class: tw`whitespace-nowrap`,
    },
    {
      id: 'last-active',
      header: 'Dernière activité',
      value: (row) => row.student.lastActive?.getTime(),
      format: (value) => (typeof value === 'number' ? dateFormat.format(value) : ''),
      class: tw`whitespace-nowrap text-gray-500`,
    },
  ])
  /** How many exercises a page has, `i`, or the whole course. */
  const total = (i?: number) =>
    progress().students[0]?.pages.reduce(
      (sum, page, j) => (i === undefined || i === j ? sum + page.exercises.length : sum),
      0,
    ) ?? 0

  return (
    <div class="relative min-h-24" aria-busy={loading() ? 'true' : 'false'}>
      <div class={{ 'opacity-40': loading() }}>
        <Show
          when={progress().students.length > 0}
          fallback={
            <p class="text-gray-500">
              Aucun·e étudiant·e n'a encore ouvert d'exercice de ce cours.
            </p>
          }
        >
          <ProgressLegend class="mb-3" />
          <div class="overflow-x-auto">
            <Table
              rows={progress().students}
              columns={columns()}
              key={(row) => row.student.id}
              exportName={`progression-${props.course.replace(/^\//, '')}`}
            />
          </div>
        </Show>
      </div>
      <div class="absolute inset-x-0 top-8 flex justify-center" hidden={!loading()}>
        <Spinner />
      </div>
    </div>
  )
}
