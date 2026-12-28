import { Meta } from '@learning/components'
import { PlaygroundLoading } from '@learning/playground/Loading'
import { clientOnly } from '@solidjs/web'
import { paths } from '../../router'

// Monaco, and the exercise kept in the browser: nothing for the server to render.
const StepPlayground = clientOnly(() => import('@learning/playground/StepPlayground'), {
  lazy: true,
})

export default function StepPlaygroundPage() {
  return (
    <Meta href={paths.playground.step} title="Atelier d'exercices">
      <StepPlayground fallback={<PlaygroundLoading />} />
    </Meta>
  )
}
