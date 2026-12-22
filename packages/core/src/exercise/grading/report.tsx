import { cn, Modal } from '@learning/components'
import { revalidate } from '@solidjs/router'
import { createMemo, createSignal, Match, Show, Switch } from 'solid-js'
import { getMyReport, reportGrading, type StepKey } from '../grading.remote'
import { buttonClass, gradeLabel, revealClass, toolClass } from './shared'

/** A signed-in student's report of a step's grading: its outcome once a teacher closed it, and a form to send one. */
export function Report(props: { step: StepKey }) {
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
        <span class={cn('px-3 py-1 text-xs text-slate-500', revealClass)}>
          Correction signalée, en attente d'un·e enseignant·e
        </span>
      </Match>
      <Match when>
        <Show when={outcome()}>
          {(text) => (
            <span class={cn('px-3 py-1 text-xs text-slate-600', revealClass)}>{text()}</span>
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
