import { Meta } from '@learning/components'
import { paths } from '@learning/ecam/router'
import type { JSX } from '@solidjs/web/jsx-runtime'

export default function Layout(props: { children: JSX.Element }) {
  return (
    <Meta href={paths.doc.gallery} title="Galerie des exercices">
      {props.children}
    </Meta>
  )
}
