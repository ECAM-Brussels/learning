import {
  countStatuses,
  exerciseStatuses,
  Modal,
  ProgressLegend,
  StatusBar,
  statusColors,
  Table,
  type ExerciseStatus,
  type TableColumn,
} from '@learning/components'
import { createMemo, Show, useContext } from 'solid-js'
import { TeacherLinks, type ExerciseContext, type ExerciseStats as Stats } from './context'
import { linkClass, toolClass } from './grading/shared'

type SequenceProgress = Awaited<ReturnType<NonNullable<ExerciseContext['getStats']>>>

type Student = Stats['students'][number]
type Status = ExerciseStatus

/** What a status says of a student: `todo` is one who opened the exercise without answering it. */
const labels = {
  correct: 'Réussi',
  incorrect: 'Échoué',
  started: 'En cours',
  todo: 'Pas encore répondu',
} satisfies Record<Status, string>
const label = (status: Status) => labels[status]

function readStatus(student: Student): Status {
  if (student.correct === true) return 'correct'
  if (student.correct === false) return 'incorrect'
  return student.submitted ? 'started' : 'todo'
}

export function ExerciseStats(props: { watch: () => AsyncIterable<Stats> }) {
  return (
    <Modal
      trigger="Montrer les statistiques de cet exercice"
      title="Statistiques de l'exercice"
      triggerClass={toolClass}
      fallback="Chargement des statistiques..."
    >
      <StatsContent watch={props.watch} />
    </Modal>
  )
}

export function SequenceStats(props: { fetch: () => Promise<SequenceProgress> }) {
  return (
    <Modal
      trigger="Montrer la progression des étudiant·es"
      title="Progression des étudiant·es"
      triggerClass={linkClass}
      fallback="Chargement des statistiques..."
      width="max-w-4xl"
    >
      <SequenceTable fetch={props.fetch} />
    </Modal>
  )
}

const results = [
  { symbol: '✗', class: statusColors.incorrect.badge },
  { symbol: '…', class: statusColors.todo.badge },
  { symbol: '✓', class: statusColors.correct.badge },
] as const

/** Ranks a result so that sorting goes from failed to succeeded, with unreached exercises last. */
function rankResult(correct: boolean | null | undefined) {
  if (correct === undefined) return undefined
  if (correct === null) return 1
  return correct ? 2 : 0
}

/** The table's name column, a link to each student's profile when the app provides one. */
function nameColumn<Row extends { id: string; name: string }>(
  profile: ((id: string) => string) | null,
): TableColumn<Row> {
  return {
    id: 'name',
    header: 'Nom',
    value: (row) => row.name,
    cell: profile
      ? (row) => (
          <a href={profile(row.id)} class="text-sky-800 hover:underline">
            {row.name}
          </a>
        )
      : undefined,
    filter: 'text',
    class: 'whitespace-nowrap',
  }
}

function SequenceTable(props: { fetch: () => Promise<SequenceProgress> }) {
  const profile = useContext(TeacherLinks)?.student ?? null
  const progress = createMemo(() => props.fetch(), { name: 'sequenceStats' })
  const students = createMemo(() =>
    progress().map((student) => ({
      ...student,
      results: new Map(student.progress.map(({ i, correct }) => [i, rankResult(correct)])),
      correct: student.progress.filter(({ correct }) => correct === true).length,
      answered: student.progress.filter(({ correct }) => correct !== null).length,
    })),
  )
  type Row = ReturnType<typeof students>[number]
  const columns = createMemo((): TableColumn<Row>[] => {
    const last = Math.max(-1, ...progress().flatMap((s) => s.progress.map(({ i }) => i)))
    const exercises = Array.from({ length: last + 1 }, (_, i): TableColumn<Row> => ({
      id: `exercise-${i}`,
      header: String(i + 1),
      label: `exercice ${i + 1}`,
      value: (row) => row.results.get(i),
      format: (rank) => (typeof rank === 'number' ? results[rank]!.symbol : ''),
      cell: (row) => {
        const rank = row.results.get(i)
        // eslint-disable-next-line solid/components-return-once -- A table cell's render function, run for each row, not a component.
        if (rank === undefined) return null
        return (
          <span class={['block rounded-sm px-1 py-0.5 font-bold', results[rank]!.class]}>
            {results[rank]!.symbol}
          </span>
        )
      },
      filter: 'select',
      align: 'center',
      class: 'w-12',
    }))
    return [
      nameColumn<Row>(profile),
      ...exercises,
      {
        id: 'correct',
        header: 'Réussis',
        value: (row) => row.correct,
        cell: (row) => `${row.correct} / ${row.answered}`,
        align: 'right',
        class: 'whitespace-nowrap',
      },
    ]
  })

  return (
    <>
      <Table
        rows={students()}
        columns={columns()}
        key={(row) => row.email}
        exportName="progression"
        empty={<p class="text-gray-500">Aucun·e étudiant·e n'a encore commencé cette série.</p>}
      />
      <Show when={students().length > 0}>
        <p class="mt-2 text-xs text-gray-500">
          ✓ réussi, ✗ échoué, … commencé sans réponse complète. La dernière colonne compte les
          exercices réussis parmi ceux auxquels l'étudiant·e a répondu.
        </p>
      </Show>
    </>
  )
}

const studentColumns = (
  profile: ((id: string) => string) | null,
): TableColumn<Student & { status: Status }>[] => [
  nameColumn(profile),
  {
    id: 'email',
    header: 'Adresse e-mail',
    value: (row) => row.email,
    filter: 'text',
    class: 'text-gray-500',
  },
  {
    id: 'status',
    header: 'Statut',
    value: (row) => exerciseStatuses.indexOf(row.status),
    format: (rank) => (typeof rank === 'number' ? label(exerciseStatuses[rank]!) : ''),
    cell: (row) => (
      <span class={['rounded-full px-2 py-0.5 text-xs', statusColors[row.status].badge]}>
        {label(row.status)}
      </span>
    ),
    filter: 'select',
  },
]

function StatsContent(props: { watch: () => AsyncIterable<Stats> }) {
  const columns = studentColumns(useContext(TeacherLinks)?.student ?? null)
  const stats = createMemo(() => props.watch(), { name: 'exerciseStats' })
  const students = createMemo(() =>
    stats().students.map((student) => ({ ...student, status: readStatus(student) })),
  )
  const counts = createMemo(() => countStatuses(students()), { name: 'exerciseStatusCounts' })
  const total = () => students().length

  return (
    <Show
      when={total() > 0}
      fallback={<p class="text-gray-500">Aucun·e étudiant·e n'a encore ouvert cet exercice.</p>}
    >
      <p class="mb-2">
        <strong>{counts().correct}</strong> sur {total()} étudiant·e{total() > 1 ? 's' : ''} ont
        réussi, <strong>{counts().incorrect}</strong> ont échoué.
      </p>
      <StatusBar counts={counts()} label={label} large />
      <ProgressLegend counts={counts()} label={label} class="mt-2 text-sm text-gray-600" />
      <details class="mt-4">
        <summary class="cursor-pointer text-sm text-gray-500">Afficher les détails</summary>
        <Table
          rows={students()}
          columns={columns}
          key={(row) => row.email}
          exportName="resultats"
          class="mt-2"
        />
      </details>
    </Show>
  )
}
