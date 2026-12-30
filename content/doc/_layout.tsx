import { BreadCrumbs, Meta, Page } from '@learning/components'
import { paths } from '@learning/ecam/router'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { DocPager, DocSidebar } from './_nav'

export default function Layout(props: { children: JSX.Element }) {
  return (
    <Page home={paths.doc()} nav={<DocSidebar />}>
      <BreadCrumbs />
      <Meta href={paths.doc} title="Documentation">
        {props.children}
        <DocPager />
      </Meta>
    </Page>
  )
}
