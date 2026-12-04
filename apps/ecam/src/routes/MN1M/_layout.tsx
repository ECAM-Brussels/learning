import { BreadCrumbs, Meta, Page } from '@learning/components'
import { ExerciseOptions, getUser } from '@learning/core'
import { useLocation, type RouteDefinition } from '@solidjs/router'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createMemo, Show } from 'solid-js'
import { paths } from '../../router'
import { sessionAt } from './sessions.meta'

export const route = {
  preload() {
    void getUser()
  },
} satisfies RouteDefinition

export default function Layout(props: { children: JSX.Element }) {
  const user = createMemo(() => getUser())
  const location = useLocation()
  const session = createMemo(() => sessionAt(location.pathname), { name: 'mn1m-session' })
  return (
    <Page>
      <BreadCrumbs />
      <Show when={user() === null}>
        <p class="mb-4 rounded-lg border border-red-100 bg-red-50 p-4">
          Si vous êtes étudiant·e à l'ECAM, nous vous invitons à vous connecter pour pouvoir
          sauvegarder votre progression. En tant qu'invité·e, vous ne sauvegarderez vos réponses que
          sur cet appareil.
        </p>
      </Show>
      <Meta href={paths.MN1M} title="MN1M: Méthodes numériques">
        <ExerciseOptions allowResubmissions>
          <Show when={session()} fallback={props.children}>
            {(session) => (
              <Meta
                title={`Séance ${session().index}: ${session().title}`}
                release={session().release}
              >
                {props.children}
              </Meta>
            )}
          </Show>
        </ExerciseOptions>
      </Meta>
    </Page>
  )
}
