import { Meta } from '@learning/components'
import { PlaygroundLoading } from '@learning/playground/Loading'
import { clientOnly } from '@solidjs/web'
import { paths } from '../../router'

const Playground = clientOnly(() => import('@learning/playground/Playground'), { lazy: true })

/**
 * The step playground's address, whose `.step` file is now a file of a page of the playground:
 * a link to it opens its file as a page there.
 */
export default function StepPlaygroundPage() {
  return (
    <Meta href={paths.playground.step} title="Bac à sable">
      <Playground fallback={<PlaygroundLoading />} fromStepPlayground={paths.playground()} />
    </Meta>
  )
}
