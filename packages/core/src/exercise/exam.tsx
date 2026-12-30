import { Boundary, PageRecorder } from '@learning/components'
import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, onSettled, Show, useContext } from 'solid-js'
import { getUser } from '../auth'
import { hasPermissions } from '../auth/permissions'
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
  // While the page hydrates, the time the server rendered it at, which an async memo carries to the browser:
  // by the browser's own clock, a test about to start would claim elements the server never rendered.
  // The time is read after an `await`, which hydration doesn't run, so that the server's value is kept.
  const renderedAt = createMemo(
    async () => {
      await Promise.resolve()
      return Date.now()
    },
    { name: 'exam-rendered-at' },
  )
  const [now, setNow] = createSignal<number | undefined>(undefined, { name: 'exam-now' })
  const started = createMemo(() => (now() ?? renderedAt()) >= start().getTime(), {
    name: 'exam-started',
  })
  onSettled(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  })
  const [showFeedback, setShowFeedback] = createSignal(false, { name: 'exam-show-feedback' })
  const recorder = useContext(PageRecorder)
  // Its exercises count in students' progress once it starts.
  const recordStart = recorder && {
    ...recorder,
    sequence: (sequence: Parameters<typeof recorder.sequence>[0]) =>
      recorder.sequence({ ...sequence, release: start().toISOString() }),
  }

  return (
    <PageRecorder value={recordStart}>
      {/* Who is asking is waited for here, not by the page around the test. */}
      <Boundary loading="Chargement du test">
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
                <input type="checkbox" onChange={(e) => setShowFeedback(e.target.checked)} />{' '}
                Montrer la correction
              </label>
            </Show>
            {props.children}
          </ExerciseOptions>
        </Show>
      </Boundary>
    </PageRecorder>
  )
}
