import { Meta } from '@learning/components'
import { paths } from '@learning/ecam/router'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { findPartTitle } from '../../_contents'

// A level of the breadcrumbs for the part, which also keeps the documentation's routes in nested lists:
// one flat list of all its pages is too deep for the types of `paths`.
export default function Layout(props: { children: JSX.Element }) {
  return (
    <Meta href={paths.doc.dev.steps} title={findPartTitle(paths.doc.dev.steps())}>
      {props.children}
    </Meta>
  )
}
