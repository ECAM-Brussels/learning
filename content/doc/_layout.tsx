import { BreadCrumbs, Meta, Page } from '@learning/components'
import { paths } from '@learning/ecam/router'
import type { JSX } from '@solidjs/web/jsx-runtime'

export default function Layout(props: { children: JSX.Element }) {
  return (
    <Page home={paths.doc()}>
      <BreadCrumbs />
      <Meta href={paths.doc} title="Documentation">
        {props.children}
      </Meta>
    </Page>
  )
}
