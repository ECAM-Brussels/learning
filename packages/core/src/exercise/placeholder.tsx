/** What stands for an exercise on the server, which doesn't render it, then in the browser until its saved answer is read. */
export function ExercisePlaceholder(props: { id?: string | undefined }) {
  return (
    <div id={props.id} class="my-4 h-32 animate-pulse rounded-xl bg-gray-100" aria-busy="true" />
  )
}
