import { BreadCrumbs, Meta, Page } from '@learning/components'
import { ExerciseOptions, getUser } from '@learning/core'
import { paths } from '@learning/ecam/router'
import { type RouteDefinition } from '@solidjs/router'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createMemo, Show } from 'solid-js'

export const route = {
  preload() {
    void getUser()
  },
} satisfies RouteDefinition

export default function Layout(props: { children: JSX.Element }) {
  const user = createMemo(() => getUser())
  return (
    <Page lang="en">
      <BreadCrumbs />
      <Show when={user() === null}>
        <p class="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm/relaxed text-sky-900">
          If you are an ECAM student, please log in to save your progress. As a guest, your answers
          are only saved on this device.
        </p>
      </Show>
      <Meta href={paths.SA4T} title="Algorithms" lang="en" teachers="ngy@ecam.be">
        <ExerciseOptions allowResubmissions>{props.children}</ExerciseOptions>
      </Meta>
    </Page>
  )
}
