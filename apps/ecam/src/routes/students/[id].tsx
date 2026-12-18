import { Boundary, Meta } from '@learning/components'
import { getStudentProgress, hasPermissions } from '@learning/core'
import { useParams } from '@solidjs/router'
import { defineFileRoute } from '@solidjs/router/fs'
import { createMemo, Show } from 'solid-js'
import { paths } from '../../router'
import { Identity, ProgressView } from '../_profile'

export const route = defineFileRoute('/students/:id', {
  preload({ params }) {
    void hasPermissions(['exercise:read'])
    void getStudentProgress(params.id)
  },
})

export default function StudentProfile() {
  const params = useParams<{ id: string }>()
  const canSee = createMemo(() => hasPermissions(['exercise:read']), { name: 'can-see-students' })
  return (
    <Meta href={paths.students} title="Étudiant·es">
      <main class="overflow-hidden rounded-b-xl bg-white pb-8 shadow-sm">
        <Boundary>
          <Show
            when={canSee()}
            fallback={
              <p class="p-8">Seul·es les enseignant·es peuvent voir le profil des étudiant·es.</p>
            }
          >
            <Boundary fallback={<p class="p-8 text-gray-500">Chargement du profil...</p>}>
              <Student id={params.id} />
            </Boundary>
          </Show>
        </Boundary>
      </main>
    </Meta>
  )
}

function Student(props: { id: string }) {
  const profile = createMemo(() => getStudentProgress(props.id), { name: 'student-profile' })
  return (
    <Show
      when={profile()}
      fallback={<p class="p-8">Aucun·e étudiant·e ne correspond à cette adresse.</p>}
    >
      {(profile) => (
        <Meta title={profile().student.name}>
          <Identity
            name={profile().student.name}
            email={profile().student.email}
            role={profile().student.role}
          />
          <div class="px-8">
            <ProgressView pages={profile().pages} self={false} />
          </div>
        </Meta>
      )}
    </Show>
  )
}
