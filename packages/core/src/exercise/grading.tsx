import { Boundary } from '@learning/components'
import { createMemo, Show } from 'solid-js'
import { getUser } from '../auth'
import { canRegrade, type RegradeScope, type StepKey } from './grading.remote'
import { Regrade } from './grading/regrade'
import { Report } from './grading/report'
import type { GradeSaved } from './grading/shared'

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
