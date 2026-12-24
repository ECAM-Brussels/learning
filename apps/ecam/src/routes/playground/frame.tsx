import { Meta } from '@learning/components'
import { clientOnly } from '@solidjs/web'
import { paths } from '../../router'

// The page a visitor writes runs in the browser only, sandboxed (`csp.ts`): nothing for the server to render.
const Frame = clientOnly(() => import('@learning/playground/Frame'), { lazy: true })

export default function PlaygroundFrame() {
  return (
    <Meta href={paths.playground.frame} title="Bac à sable">
      <Frame />
    </Meta>
  )
}
