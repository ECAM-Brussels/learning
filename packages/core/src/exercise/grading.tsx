import { Boundary, cn, Modal, tw } from '@learning/components'
import { revalidate } from '@solidjs/router'
import { createMemo, createSignal, For, Match, Show, Switch, useContext } from 'solid-js'
import { getUser } from '../auth'
import { TeacherLinks } from './context'
import {
  applyRegrade,
  canRegrade,
  countOpenReports,
  fetchAnswers,
  getMyReport,
  getStepReports,
  listReports,
  rejectReport,
  reportGrading,
  type GradingReport,
  type RegradeScope,
  type StepKey,
} from './grading.remote'

/** What shows reports once some are closed: the step's own, the count of open ones in the menu, and the list on `/reports`. */
const closedReports = (scope: RegradeScope) => [
  getStepReports.keyFor(scope),
  countOpenReports.key,
  listReports.key,
]

/** Grades a saved answer as the step now does, or gives null when the answer is to another question. */
export type GradeSaved = (saved: {
  data: unknown
  state: unknown
  stepName?: string | null
  version?: number | null
}) => Promise<boolean | null>

/** A quiet text button. */
export const linkClass = tw`cursor-pointer rounded-lg px-3 py-1 text-xs text-slate-500 transition hover:bg-slate-100 hover:text-slate-700`
/**
 * What sits under a step, a tool or a note: with a mouse, hidden until it is over the step
 * or the tool has the keyboard focus, so as not to distract from the exercise;
 * always shown on a touch screen, which can't hover.
 */
const revealClass = tw`transition focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/step:opacity-100`
/** A tool under a step, such as « Recommencer l'exercice », shown as `revealClass` says. */
export const toolClass = [linkClass, revealClass]

const buttonClass = tw`cursor-pointer rounded-lg bg-sky-800 px-3 py-1.5 text-sm font-bold text-sky-50 hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500`
const gradeLabel = (correct: boolean | null | undefined) =>
  correct === true ? 'correcte' : correct === false ? 'incorrecte' : 'sans note'

/** A saved answer as text, one `name = value` per input, on lines of their own when one has several. */
export function formatAnswer(state: unknown) {
  if (!state || typeof state !== 'object') return ''
  const entries = Object.entries(state).map(([name, value]) => {
    const text = typeof value === 'string' ? value : JSON.stringify(value)
    return text.includes('\n') ? `${name} =\n${text}` : `${name} = ${text}`
  })
  // Shown with its whitespace: code, such as Python, needs its lines and indentation.
  return entries.join(entries.some((entry) => entry.includes('\n')) ? '\n' : ', ')
}

/**
 * Below a step: for a student signed in, a way to report its grading;
 * for its course's teachers, its reports and the regrade of every answer.
 */
export function GradingTools(props: {
  step: StepKey
  scope: RegradeScope
  submitted: boolean
  showFeedback: boolean
  grade: GradeSaved
}) {
  const user = createMemo(() => getUser(), { name: 'grading-user' })
  const teacher = createMemo(() => canRegrade(props.step.url), { name: 'can-regrade' })
  return (
    <Boundary>
      <Show when={user() && props.submitted && props.showFeedback}>
        <Report step={props.step} />
      </Show>
      <Show when={teacher()}>
        <Regrade scope={props.scope} grade={props.grade} />
      </Show>
    </Boundary>
  )
}

function Report(props: { step: StepKey }) {
  const report = createMemo(() => getMyReport(props.step), { name: 'my-report' })
  const outcome = () => {
    const r = report()
    if (r?.status === 'rejected') return `Signalement refusé${r.reply ? ` : ${r.reply}` : '.'}`
    if (r?.status === 'regraded') {
      return r.regradedTo === r.correct
        ? 'Recorrigé par un·e enseignant·e : la correction ne change pas.'
        : `Recorrigé par un·e enseignant·e : la réponse est maintenant ${gradeLabel(r.regradedTo)}.`
    }
    return null
  }
  return (
    <Switch>
      <Match when={report()?.status === 'open'}>
        <span class={`px-3 py-1 text-xs text-slate-500 ${revealClass}`}>
          Correction signalée, en attente d'un·e enseignant·e
        </span>
      </Match>
      <Match when>
        <Show when={outcome()}>
          {(text) => (
            <span class={`px-3 py-1 text-xs text-slate-600 ${revealClass}`}>{text()}</span>
          )}
        </Show>
        <ReportForm step={props.step} />
      </Match>
    </Switch>
  )
}

function ReportForm(props: { step: StepKey }) {
  const [sending, setSending] = createSignal(false)
  return (
    <Modal
      trigger="Signaler une erreur de correction"
      title="Signaler une erreur de correction"
      triggerClass={toolClass}
    >
      <form
        class="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget
          const comment = new FormData(form).get('comment')
          setSending(true)
          try {
            await reportGrading(props.step, typeof comment === 'string' ? comment : '')
            form.reset()
            form.closest('dialog')?.close()
            revalidate(getMyReport.keyFor(props.step))
          } finally {
            setSending(false)
          }
        }}
      >
        <p class="text-sm text-gray-600">
          Si vous pensez que votre réponse a été mal corrigée, un·e enseignant·e du cours vérifiera
          la correction et, si elle est modifiée, toutes les réponses à cet exercice seront
          corrigées à nouveau.
        </p>
        <label class="flex flex-col gap-1 text-sm">
          Pourquoi votre réponse est-elle juste (ou fausse){' '}?
          <textarea
            name="comment"
            class="min-h-24 rounded-sm border border-gray-300 p-2"
            maxlength={2000}
          />
        </label>
        <div>
          <button type="submit" class={buttonClass} disabled={sending()}>
            {sending() ? 'Envoi...' : 'Envoyer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Regrade(props: { scope: RegradeScope; grade: GradeSaved }) {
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
      fallback="Chargement..."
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
type Graded = Answer & { now: boolean | null | 'error'; error?: string; apply: boolean }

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
  const changes = () =>
    (graded() ?? []).filter(
      (a): a is Graded & { now: boolean } => typeof a.now === 'boolean' && a.now !== a.correct,
    )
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
      all
        .filter((a) => typeof a.now === 'boolean')
        .map((a) => ({
          userEmail: a.userEmail,
          sequencePosition: a.sequencePosition,
          correct: a.apply ? (a.now as boolean) : a.correct,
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
          {progress()
            ? `Correction... ${progress()![0]} / ${progress()![1]}`
            : 'Corriger à nouveau (aperçu)'}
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
