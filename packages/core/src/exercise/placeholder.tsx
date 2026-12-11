/** What the server renders in place of an exercise, which only the browser renders. */
export function ExercisePlaceholder() {
  return <div class="my-4 h-32 animate-pulse rounded-xl bg-gray-100" aria-busy="true" />
}
