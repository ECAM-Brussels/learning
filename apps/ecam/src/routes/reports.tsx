import { Boundary, Meta, Skeleton, tw } from '@learning/components'
import { exerciseAnchor, formatAnswer, listReports, type GradingReport } from '@learning/core'
import { useSearchParams, type RouteDefinition } from '@solidjs/router'
import { createMemo, For, Show } from 'solid-js'
import * as v from 'valibot'
import { pageEntry, paths } from '../router'
import { dateFormat } from './_profile'

export const route = {
  search: v.object({ all: v.optional(v.string()) }),
} satisfies RouteDefinition

const statuses = { open: 'Ouvert', regraded: 'Recorrigé', rejected: 'Refusé' }

export default function Reports() {
  const [params] = useSearchParams(paths.reports)
  const chip = (active: boolean) => [
    tw`rounded-full border px-3 py-1 text-sm`,
    active
      ? tw`border-sky-800 bg-sky-800 text-white`
      : tw`border-gray-300 text-gray-600 hover:border-sky-800 hover:text-sky-800`,
  ]
  return (
    <Meta href={paths.reports} title="Signalements">
      <main class="rounded-b-xl bg-white p-8 shadow-sm">
        <h1 class="mb-2 text-3xl font-bold text-sky-900">Signalements</h1>
        <p class="mb-6 text-gray-600">
          Les réponses que des étudiant·es pensent mal corrigées, dans les cours dont vous êtes
          enseignant·e. Chaque exercice se recorrige depuis sa page, avec le bouton «{' '}
          Recorriger{' '}» sous l'exercice.
        </p>
        <nav class="mb-6 flex gap-2" aria-label="Signalements">
          <a href={paths.reports} class={chip(!params.all)}>
            Ouverts
          </a>
          <a href={paths.reports({ all: '1' })} class={chip(!!params.all)}>
            Tous
          </a>
        </nav>
        <Boundary
          fallback={
            <Skeleton label="Chargement des signalements">
              <Skeleton.Bar class="h-24 rounded-xl" />
              <Skeleton.Bar class="h-24 rounded-xl" />
            </Skeleton>
          }
        >
          <List status={params.all ? 'all' : 'open'} />
        </Boundary>
      </main>
    </Meta>
  )
}

/** The reports grouped by exercise, in the order of their latest report. */
function List(props: { status: 'open' | 'all' }) {
  const reports = createMemo(() => listReports(props.status), { name: 'reports' })
  const exercises = createMemo(() => {
    const groups = new Map<string, GradingReport[]>()
    for (const report of reports()) {
      const key = JSON.stringify([report.url, report.sequenceId, report.position])
      groups.set(key, [...(groups.get(key) ?? []), report])
    }
    return [...groups.values()]
  })
  return (
    <Show when={exercises().length > 0} fallback={<p>Aucun signalement.</p>}>
      <ul class="flex flex-col gap-6">
        <For each={exercises()}>
          {(group) => {
            const first = group[0]!
            return (
              <li>
                <h2 class="font-bold">
                  <a
                    class="text-sky-800 hover:underline"
                    href={`${first.url}#${exerciseAnchor(first.sequenceId)}`}
                  >
                    {pageEntry(first.url)?.title ?? first.url}, exercice «{' '}
                    {first.sequenceId}
                    {' '}»{first.position > 0 ? `, étape ${first.position + 1}` : ''}
                  </a>
                </h2>
                <ul class="mt-2 flex flex-col gap-2">
                  <For each={group}>{(report) => <Report report={report} />}</For>
                </ul>
              </li>
            )
          }}
        </For>
      </ul>
    </Show>
  )
}

function Report(props: { report: GradingReport }) {
  return (
    <li class="rounded-lg border border-gray-200 p-3 text-sm">
      <div class="flex flex-wrap items-baseline gap-x-3">
        <a
          class="font-bold text-sky-800 hover:underline"
          href={paths.students(props.report.studentId)}
        >
          {props.report.name}
        </a>
        <span class="text-gray-500">{dateFormat.format(new Date(props.report.created))}</span>
        <span class="text-gray-500">{statuses[props.report.status]}</span>
      </div>
      <pre class="font-mono whitespace-pre-wrap">{formatAnswer(props.report.state)}</pre>
      <Show when={props.report.comment}>
        <p class="whitespace-pre-wrap italic">
          «{' '}
          {props.report.comment}
          {' '}»
        </p>
      </Show>
      <Show when={props.report.reply}>
        <p>
          Réponse{' '}: {props.report.reply}
        </p>
      </Show>
    </li>
  )
}
