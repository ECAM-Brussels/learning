import { Meta } from '@learning/components'
import { clientOnly } from '@solidjs/web'
import { paths } from '../../router'

// Monaco, and pages kept in the browser: nothing for the server to render.
const Playground = clientOnly(() => import('@learning/playground/Playground'), { lazy: true })

export default function PlaygroundPage() {
  return (
    <Meta href={paths.playground} title="Bac à sable">
      <Playground fallback={<p class="p-8 text-slate-500">Chargement du bac à sable…</p>} />
    </Meta>
  )
}
