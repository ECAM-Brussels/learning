import { Meta } from '@learning/components'
import { PlaygroundLoading } from '@learning/playground/Loading'
import { clientOnly } from '@solidjs/web'
import { paths } from '../../router'

// Monaco, and pages kept in the browser: nothing for the server to render.
const Playground = clientOnly(() => import('@learning/playground/Playground'), { lazy: true })

export default function PlaygroundPage() {
  return (
    <Meta href={paths.playground} title="Bac à sable">
      <Playground fallback={<PlaygroundLoading />} />
    </Meta>
  )
}
