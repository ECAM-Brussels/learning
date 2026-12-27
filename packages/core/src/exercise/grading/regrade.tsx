import { cn, Modal } from '@learning/components'
import { revalidate } from '@solidjs/router'
import { createMemo, createSignal, For, Show, useContext } from 'solid-js'
import { TeacherLinks } from '../context'
import {
  applyRegrade,
  fetchAnswers,
  getStepReports,
  rejectReport,
  type GradingReport,
  type RegradeScope,
} from '../grading.remote'
import {
  buttonClass,
  closedReports,
  formatAnswer,
  gradeLabel,
  linkClass,
  toolClass,
  type GradeSaved,
} from './shared'

/** A teacher's tools for a step: its reports, and the regrade of every saved answer. */
export function Regrade(props: { scope: RegradeScope; grade: GradeSaved }) {
  const reports = createMemo(() => getStepReports(props.scope), { name: 'step-reports' })
  const open = () => reports().filter((r) => r.status === 'open').length
  return (
    <Modal
      trigger={
        open() > 0 ? `Recorriger (${open()} signalement${open() > 1 ? 's' : ''})` : 'Recorriger'
      }
      // Open reports are news for the teacher: always shown.
      triggerClass={open() > 0 ? cn(linkClass, 'font-bold text-amber-700') : toolClass}
      title="Recorriger l'exercice"
      loading="Chargement des signalements"
      width="max-w-4xl"
    >
      <div class="flex flex-col gap-6">
        <Show when={reports().length > 0}>
          <section>
            <h3 class="mb-2 font-bold">Signalements</h3>
            <ul class="flex flex-col gap-3">
              <For each={reports()}>
                {(report) => <ReportItem report={report} scope={props.scope} grade={props.grade} />}
              </For>
            </ul>
          </section>
        </Show>
        <RegradeAll scope={props.scope} grade={props.grade} />
      </div>
    </Modal>
  )
}

function ReportItem(props: { report: GradingReport; scope: RegradeScope; grade: GradeSaved }) {
  const profile = useContext(TeacherLinks)?.student
  const [tested, setTested] = createSignal<string>()
  const statuses = { open: 'ouvert', regraded: 'recorrigé', rejected: 'refusé' }
  return (
    <li class="rounded-lg border border-gray-200 p-3 text-sm">
      <div class="flex flex-wrap items-baseline gap-x-3">
        <Show when={profile} fallback={<b>{props.report.name}</b>}>
          {(link) => (
            <a class="font-bold text-sky-800 hover:underline" href={link()(props.report.studentId)}>
              {props.report.name}
            </a>
          )}
        </Show>
        <span class="text-gray-500">{new Date(props.report.created).toLocaleString('fr-BE')}</span>
        <span class="text-gray-500">{statuses[props.report.status]}</span>
        <Show when={props.scope.sequencePosition === null}>
          <span class="text-gray-500">question {props.report.sequencePosition + 1}</span>
        </Show>
      </div>
      <pre class="font-mono whitespace-pre-wrap">{formatAnswer(props.report.state)}</pre>
      <p>Corrigée {gradeLabel(props.report.correct)} au moment du signalement.</p>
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
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          class={linkClass}
          onClick={async () => {
            setTested('Correction en cours...')
            try {
              const correct = await props.grade(props.report)
              setTested(
                correct === null
                  ? 'Cette réponse est à une autre question que celle de cette page.'
                  : `La correction actuelle la juge ${gradeLabel(correct)}.`,
              )
            } catch (error) {
              setTested(`La correction a échoué : ${String(error)}`)
            }
          }}
        >
          Tester la correction actuelle
        </button>
        <Show when={tested()}>{(text) => <span>{text()}</span>}</Show>
      </div>
      <Show when={props.report.status === 'open'}>
        <form
          class="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            const reply = new FormData(e.currentTarget).get('reply')
            await rejectReport(props.report.id, typeof reply === 'string' ? reply : '')
            revalidate(closedReports(props.scope))
          }}
        >
          <input
            name="reply"
            class="grow rounded-sm border border-gray-300 px-2 py-1"
            placeholder="Pourquoi la correction est juste"
          />
          <button type="submit" class={linkClass}>
            Refuser le signalement
          </button>
        </form>
      </Show>
    </li>
  )
}

type Answer = Awaited<ReturnType<typeof fetchAnswers>>[number]
/**
 * An answer graded again: right or wrong now, null when it answers another question, or the error its grading threw.
 * `apply` is whether the teacher keeps the change.
 */
type Graded = Answer & { apply: boolean } & (
    { now: boolean | null } | { now: 'error'; error: string }
  )
type Regraded = Graded & { now: boolean }

const isRegraded = (answer: Graded): answer is Regraded => typeof answer.now === 'boolean'

/** Runs promises a few at a time, so that a step that asks SymAPI doesn't send it everything at once. */
async function inBatches<T, R>(items: T[], run: (item: T) => Promise<R>, onDone: () => void) {
  const results: R[] = Array.from({ length: items.length })
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await run(items[i]!)
      onDone()
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  return results
}

function RegradeAll(props: { scope: RegradeScope; grade: GradeSaved }) {
  const [graded, setGraded] = createSignal<Graded[]>()
  const [progress, setProgress] = createSignal<[number, number]>()
  const [saved, setSaved] = createSignal<string>()
  const changes = () => (graded() ?? []).filter(isRegraded).filter((a) => a.now !== a.correct)
  const count = (filter: (a: Graded) => boolean) => (graded() ?? []).filter(filter).length

  async function preview() {
    setSaved(undefined)
    setGraded(undefined)
    const answers = await fetchAnswers(props.scope)
    let done = 0
    setProgress([0, answers.length])
    const results = await inBatches(
      answers,
      async (answer): Promise<Graded> => {
        try {
          return { ...answer, now: await props.grade(answer), apply: true }
        } catch (error) {
          return { ...answer, now: 'error', error: String(error), apply: false }
        }
      },
      () => setProgress([++done, answers.length]),
    )
    setProgress(undefined)
    setGraded(results)
  }

  async function save() {
    const all = graded() ?? []
    const applied = changes().filter((a) => a.apply)
    const result = await applyRegrade(
      props.scope,
      applied.map((a) => ({
        userEmail: a.userEmail,
        sequencePosition: a.sequencePosition,
        from: a.correct,
        to: a.now,
      })),
      all.filter(isRegraded).map((a) => ({
        userEmail: a.userEmail,
        sequencePosition: a.sequencePosition,
        correct: a.apply ? a.now : a.correct,
      })),
    )
    setGraded(undefined)
    setSaved(
      `${result.changed} note${result.changed > 1 ? 's' : ''} modifiée${result.changed > 1 ? 's' : ''}` +
        (result.skipped > 0
          ? `, ${result.skipped} laissée(s), car l'étudiant·e a répondu entre-temps`
          : '') +
        `, ${result.closed} signalement${result.closed > 1 ? 's' : ''} fermé${result.closed > 1 ? 's' : ''}.`,
    )
    revalidate(closedReports(props.scope))
  }

  return (
    <section class="flex flex-col gap-3 text-sm">
      <h3 class="font-bold">Recorriger toutes les réponses</h3>
      <p class="text-gray-600">
        Une fois la correction de l'exercice corrigée et déployée, la correction actuelle est
        appliquée dans ce navigateur à toutes les réponses soumises
        {props.scope.sequencePosition === null ? ' à cette question' : ''}. Rien n'est enregistré
        avant d'avoir relu les changements.
      </p>
      <div>
        <button type="button" class={buttonClass} disabled={!!progress()} onClick={preview}>
          <Show when={progress()} fallback="Corriger à nouveau (aperçu)">
            {(done) => (
              <>
                Correction... {done()[0]} / {done()[1]}
              </>
            )}
          </Show>
        </button>
      </div>
      <Show when={saved()}>{(text) => <p class="font-bold text-green-800">{text()}</p>}</Show>
      <Show when={graded()}>
        <p>
          {count(() => true)} réponse(s){' '}: {count((a) => a.now === a.correct)} inchangée(s),{' '}
          {changes().length} à changer
          {count((a) => a.now === null) > 0
            ? `, ${count((a) => a.now === null)} à une autre question, ignorée(s)`
            : ''}
          {count((a) => a.now === 'error') > 0
            ? `, ${count((a) => a.now === 'error')} dont la correction a échoué, ignorée(s)`
            : ''}
          .
        </p>
        <Show when={changes().length > 0}>
          <table class="w-full text-left">
            <thead>
              <tr class="border-b border-gray-200">
                <th />
                <th>Nom</th>
                <th>Réponse</th>
                <th>Avant</th>
                <th>Après</th>
              </tr>
            </thead>
            <tbody>
              <For each={changes()}>
                {(answer) => (
                  <tr class="border-b border-gray-100 align-top">
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Changer la note de ${answer.name}`}
                        checked={answer.apply}
                        // A click, which keyboards send too: happy-dom sends no change for it.
                        onClick={(e) => {
                          const apply = e.currentTarget.checked
                          setGraded((all) =>
                            all?.map((a) =>
                              a.userEmail === answer.userEmail &&
                              a.sequencePosition === answer.sequencePosition
                                ? { ...a, apply }
                                : a,
                            ),
                          )
                        }}
                      />
                    </td>
                    <td>{answer.name}</td>
                    <td class="font-mono whitespace-pre-wrap">{formatAnswer(answer.state)}</td>
                    <td>{gradeLabel(answer.correct)}</td>
                    <td>{gradeLabel(answer.now)}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Show>
        <div>
          <button type="button" class={buttonClass} onClick={save}>
            {changes().some((a) => a.apply)
              ? `Enregistrer ${changes().filter((a) => a.apply).length} changement(s)`
              : 'Fermer les signalements sans changer de note'}
          </button>
        </div>
      </Show>
    </section>
  )
}
