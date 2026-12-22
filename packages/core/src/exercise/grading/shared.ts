import { tw } from '@learning/components'
import { countOpenReports, getStepReports, listReports, type RegradeScope } from '../grading.remote'

/** What shows reports once some are closed: the step's own, the count of open ones in the menu, and the list on `/reports`. */
export const closedReports = (scope: RegradeScope) => [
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
export const revealClass = tw`transition focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/step:opacity-100`
/** A tool under a step, such as « Recommencer l'exercice », shown as `revealClass` says. */
export const toolClass = [linkClass, revealClass]

export const buttonClass = tw`cursor-pointer rounded-lg bg-sky-800 px-3 py-1.5 text-sm font-bold text-sky-50 hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500`
export const gradeLabel = (correct: boolean | null | undefined) =>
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
