import { BreadCrumbs, Meta, Page } from '@learning/components'
import { ExerciseOptions, getUser, MyPageProgress } from '@learning/core'
import { paths } from '@learning/ecam/router'
import { useLocation, type RouteDefinition } from '@solidjs/router'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createMemo, Show } from 'solid-js'

export const route = {
  preload() {
    void getUser()
  },
} satisfies RouteDefinition

export default function Layout(props: { children: JSX.Element }) {
  const user = createMemo(() => getUser())
  const location = useLocation()
  return (
    <Page home={paths.MN1M()} status={<MyPageProgress url={location.pathname} />}>
      <BreadCrumbs />
      <Show when={user() === null}>
        <p class="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm/relaxed text-sky-900">
          Si vous êtes étudiant·e à l'ECAM, nous vous invitons à vous connecter pour pouvoir
          sauvegarder votre progression. En tant qu'invité·e, vous ne sauvegarderez vos réponses que
          sur cet appareil.
        </p>
      </Show>
      <Meta href={paths.MN1M} title="MN1M: Méthodes numériques" teachers="ngy@ecam.be">
        <ExerciseOptions allowResubmissions>{props.children}</ExerciseOptions>
      </Meta>
    </Page>
  )
}
