import { Meta } from '@learning/components'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { paths } from '../../../router'

export default function Layout(props: { children: JSX.Element }) {
  return (
    <Meta href={paths.doc.gallery} title="Galerie des exercices">
      {props.children}
    </Meta>
  )
}
