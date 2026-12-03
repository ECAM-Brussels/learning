import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, onSettled, refresh, Show } from 'solid-js'
import { getUser } from '../auth'
import { hasPermissions } from '../permissions'
import { ExerciseOptions } from './options'

/**
 * A test that signed-in students see from `start`, answer until `end`, and get corrected after `end`.
 * Teachers see it at any time, can always answer, and can show the correction to check it.
 * Dates are `Date` objects or text such as `'2026-10-09 12:45'`.
 *
 * @example
 * <Exam start="2026-10-09 12:45" end="2026-10-09 13:45">
 *   <Sequence id="diagnostic-test-algebra">…</Sequence>
 * </Exam>
 */
export function Exam(props: { start: Date | string; end: Date | string; children: JSX.Element }) {
  const start = () => new Date(props.start)
  const isTeacher = createMemo(() => hasPermissions(['draft:read']), { name: 'exam-is-teacher' })
  const user = createMemo(() => getUser(), { name: 'exam-user' })
  const started = createMemo(() => new Date() >= start(), { name: 'exam-started' })
  onSettled(() => {
    const interval = setInterval(() => {
      void refresh(started)
    }, 1000)
    return () => clearInterval(interval)
  })
  const [showFeedback, setShowFeedback] = createSignal(false, { name: 'exam-show-feedback' })

  return (
    <Show
      when={user() && (started() || isTeacher())}
      fallback={
        <Show
          when={started()}
          fallback={
            <p>
              Ce test sera disponible à partir du{' '}
              {start().toLocaleString('fr-BE', { dateStyle: 'long', timeStyle: 'short' })}.
            </p>
          }
        >
          <p>Connectez-vous pour passer ce test.</p>
        </Show>
      }
    >
      <ExerciseOptions
        showFeedback={showFeedback() || props.end}
        readOnly={isTeacher() ? false : props.end}
      >
        <Show when={isTeacher()}>
          <label>
            <input type="checkbox" onChange={(e) => setShowFeedback(e.target.checked)} /> Montrer la
            correction
          </label>
        </Show>
        {props.children}
      </ExerciseOptions>
    </Show>
  )
}
