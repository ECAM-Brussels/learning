import { cn, Spinner, tw } from '@learning/components'

/** The widths of the lines of code a skeleton shows, as a page's lines vary. */
const lines = [
  tw`w-1/3`,
  tw`w-0`,
  tw`w-2/3`,
  tw`w-1/2`,
  tw`w-3/5`,
  tw`w-0`,
  tw`w-1/4`,
  tw`w-3/4`,
  tw`w-2/5`,
  tw`w-0`,
  tw`w-1/2`,
]

/** Lines of code that pulse where an editor is about to be. */
export function CodeSkeleton(props: { class?: string }) {
  return (
    <div aria-hidden="true" class={cn('animate-pulse space-y-3 py-4 pr-6 pl-12', props.class)}>
      {lines.map((width) => (
        <div class={cn('h-3 rounded-full bg-slate-200', width)} />
      ))}
    </div>
  )
}

/** A spinner that says what loads, where a page is about to show. */
export function PageSpinner(props: { label: string; class?: string }) {
  return (
    <div class={cn('flex flex-col items-center justify-center gap-4 text-slate-500', props.class)}>
      <Spinner />
      <p class="text-sm">{props.label}</p>
    </div>
  )
}

/**
 * The playground as it will be, while its editor loads: its toolbar, its code and its page,
 * at the height the playground takes, so that nothing moves once it is there.
 */
export function PlaygroundLoading() {
  return (
    <div class="flex h-[calc(100dvh-3.5rem-1px)] flex-col bg-white">
      <div
        aria-hidden="true"
        class="flex animate-pulse items-center gap-2 border-b border-slate-200 px-3 py-2 sm:px-4"
      >
        <div class="h-8 w-56 rounded-md bg-slate-100" />
        <div class="h-8 w-48 rounded-md bg-slate-100" />
        <div class="hidden h-8 w-48 rounded-md bg-slate-100 sm:block" />
        <div class="ml-auto hidden h-8 w-24 rounded-md bg-slate-100 md:block" />
      </div>
      <div class="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        <CodeSkeleton class="hidden border-r border-slate-200 lg:block" />
        <PageSpinner label="Chargement du bac à sable…" class="bg-slate-50" />
      </div>
    </div>
  )
}
