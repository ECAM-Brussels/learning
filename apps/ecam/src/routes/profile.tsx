import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { Boundary, Fa, Meta } from '@learning/components'
import { getMyProgress, getRole, getUser, hasPermissions, login } from '@learning/core'
import { type RouteDefinition } from '@solidjs/router'
import { createMemo, Show } from 'solid-js'
import { paths } from '../router'
import { Identity, ProgressView } from './_profile'

export const route = {
  preload() {
    void getUser()
    void getRole()
    void getMyProgress()
  },
} satisfies RouteDefinition

export default function Profile() {
  const user = createMemo(() => getUser())
  const role = createMemo(() => getRole(), { name: 'profile-role' })
  return (
    <Meta href={paths.profile} title="Mon profil">
      <main class="overflow-hidden rounded-b-xl bg-white pb-8 shadow-sm">
        <Boundary>
          <Show
            when={user()}
            fallback={
              <p class="p-8">
                Connectez-vous pour retrouver votre progression.{' '}
                <button
                  class="cursor-pointer text-sky-800 underline"
                  onClick={async () => {
                    await login({ provider: 'microsoft' })
                  }}
                >
                  Se connecter
                </button>
              </p>
            }
          >
            {(user) => (
              <>
                <Identity name={user().name} email={user().email} role={role()} />
                <div class="px-8">
                  <Boundary>
                    <StudentsLink />
                  </Boundary>
                  <Boundary
                    fallback={<p class="text-gray-500">Chargement de votre progression...</p>}
                  >
                    <MyProgress />
                  </Boundary>
                </div>
              </>
            )}
          </Show>
        </Boundary>
      </main>
    </Meta>
  )
}

function StudentsLink() {
  const canSee = createMemo(() => hasPermissions(['exercise:read']), { name: 'can-see-students' })
  return (
    <Show when={canSee()}>
      <a
        href={paths.students}
        class="group mb-6 flex items-center justify-between rounded-xl border border-sky-100 bg-sky-50 px-5 py-3 font-bold text-sky-800 hover:border-sky-300"
      >
        Voir la progression des étudiant·es
        <Fa icon={faChevronRight} class="text-xs text-sky-300 group-hover:text-sky-800" />
      </a>
    </Show>
  )
}

function MyProgress() {
  const pages = createMemo(async () => (await getMyProgress()) ?? [], { name: 'my-progress' })
  return <ProgressView pages={pages()} self />
}
