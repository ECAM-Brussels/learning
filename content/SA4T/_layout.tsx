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
        <p class="mb-4 rounded-lg border border-red-100 bg-red-50 p-4">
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
