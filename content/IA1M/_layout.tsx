import { BreadCrumbs, MathNotation, Meta, Page } from '@learning/components'
import { getUser } from '@learning/core'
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
    <Page>
      <BreadCrumbs />
      <Show when={user() === null}>
        <p class="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm/relaxed text-sky-900">
          Si vous êtes étudiant·e à l'ECAM, nous vous invitons à vous connecter pour pouvoir
          sauvegarder votre progression. En tant qu'invité·e, vous ne sauvegarderez vos réponses que
          sur cet appareil.
        </p>
      </Show>
      <Meta
        href={paths.IA1M}
        title="Fondations mathématiques de l'IA"
        lang="en"
        teachers="hil@ecam.be"
        release="2027-01-31T18:00+01:00"
      >
        <MathNotation matrixDelimiters="parentheses" vectors="bold">
          {/* Italic correction: keep italic text from crowding the following punctuation. */}
          <div class="[&_em]:pr-[0.20em]">{props.children}</div>
        </MathNotation>
      </Meta>
    </Page>
  )
}
