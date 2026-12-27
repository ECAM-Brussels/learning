import { Skeleton } from '@learning/components'

/**
 * What stands for an exercise on the server, which doesn't render it, then in the browser until its saved answer is read:
 * the frame of an exercise, its statement and its answer's field. The end-to-end tests wait for what is `aria-busy`.
 */
export function ExercisePlaceholder(props: { id?: string | undefined }) {
  return (
    <div
      id={props.id}
      role="status"
      aria-busy="true"
      aria-label="Chargement de l'exercice"
      class="my-4 flex h-32 flex-col justify-center gap-3 rounded-2xl border-l-4 border-gray-200 p-5 pl-6 ring-1 ring-gray-100"
    >
      <Skeleton.Bar class="w-3/4" />
      <Skeleton.Bar class="w-1/2" />
      <Skeleton.Bar class="h-9 w-48" />
    </div>
  )
}
